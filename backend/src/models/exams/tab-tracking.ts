import { createHash } from "node:crypto";
import { getDatabase } from "../../db/client";
import {
  checkTestMutation,
  failTest,
  randomBase64Url,
  requireTestSession,
} from "./session";
import type { ExamTabActivity } from "./types";

type TabRow = {
  attempt_id: string;
  kind: ExamTabActivity["kind"];
  tab_title: string;
  website: string;
  occurred_at: number;
  last_seen_at: number;
};

const tokenHash = (value: string) =>
  createHash("sha256").update(value).digest("hex");

function serialize(row: TabRow): ExamTabActivity {
  return {
    kind: row.kind,
    title: row.tab_title,
    website: row.website,
    occurredAt: Number(row.occurred_at),
    lastSeenAt: Number(row.last_seen_at),
  };
}

export async function createExtensionLink(request: Request, attemptId: string) {
  const session = await requireTestSession(request);
  checkTestMutation(request, session);
  const db = await getDatabase();
  const attempt = await db
    .prepare(
      "SELECT status, deadline_at FROM test_attempts WHERE id = ? AND session_id = ? AND is_preview = 0",
    )
    .bind(attemptId, session.id)
    .first<{ status: string; deadline_at: number }>();
  if (!attempt)
    failTest(404, "ATTEMPT_NOT_FOUND", "This attempt was not found.");
  const now = Date.now();
  if (attempt.status !== "in-progress" || Number(attempt.deadline_at) <= now) {
    failTest(409, "ATTEMPT_FINISHED", "This attempt has finished.");
  }
  const token = randomBase64Url(32);
  await db
    .prepare(
      "INSERT INTO test_extension_links (token_hash, attempt_id, expires_at) VALUES (?, ?, ?)",
    )
    .bind(tokenHash(token), attemptId, Number(attempt.deadline_at))
    .run();
  return Response.json(
    { token, expiresAt: Number(attempt.deadline_at), serverTime: now },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

function validWebsite(value: string): boolean {
  if (["new-tab", "browser", "local-file"].includes(value)) return true;
  try {
    const url = new URL(`https://${value}`);
    return (
      url.hostname === value &&
      url.host === value &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export async function recordExtensionActivity(request: Request) {
  const bearer = request.headers
    .get("authorization")
    ?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  if (!bearer)
    failTest(
      401,
      "EXTENSION_LINK_REQUIRED",
      "Reconnect the extension from your exam.",
    );
  const db = await getDatabase();
  const now = Date.now();
  const link = await db
    .prepare(
      `SELECT a.id, a.status, a.started_at, a.deadline_at FROM test_extension_links l
    JOIN test_attempts a ON a.id = l.attempt_id WHERE l.token_hash = ? AND l.expires_at > ? AND a.is_preview = 0`,
    )
    .bind(tokenHash(bearer), now)
    .first<{
      id: string;
      status: string;
      started_at: number;
      deadline_at: number;
    }>();
  if (!link)
    failTest(
      401,
      "EXTENSION_LINK_EXPIRED",
      "Reconnect the extension from your exam.",
    );
  if (link.status !== "in-progress" || Number(link.deadline_at) <= now) {
    failTest(409, "ATTEMPT_FINISHED", "This attempt has finished.");
  }
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  ) {
    failTest(415, "JSON_REQUIRED", "Send tab updates as JSON.");
  }
  const text = await request.text();
  if (text.length > 48000)
    failTest(413, "BODY_TOO_LARGE", "Too many tab updates.");
  let body: { events?: unknown } | null;
  try {
    body = JSON.parse(text);
  } catch {
    failTest(400, "INVALID_TAB_ACTIVITY", "Invalid tab update.");
  }
  if (
    !body ||
    !Array.isArray(body.events) ||
    body.events.length < 1 ||
    body.events.length > 51
  ) {
    failTest(400, "INVALID_TAB_ACTIVITY", "Send between 1 and 51 tab updates.");
  }
  const statements = body.events.map((value: unknown) => {
    if (!value || typeof value !== "object")
      failTest(400, "INVALID_TAB_ACTIVITY", "Invalid tab update.");
    const event = value as Record<string, unknown>;
    if (
      typeof event.id !== "string" ||
      !/^[A-Za-z0-9_-]{1,80}$/.test(event.id) ||
      typeof event.kind !== "string" ||
      !["tab", "browser-unfocused"].includes(event.kind) ||
      typeof event.title !== "string" ||
      event.title.length > 300 ||
      typeof event.website !== "string" ||
      event.website.length > 253 ||
      typeof event.occurredAt !== "number" ||
      !Number.isSafeInteger(event.occurredAt) ||
      event.occurredAt < Number(link.started_at) - 5000 ||
      event.occurredAt > now + 10000
    ) {
      failTest(400, "INVALID_TAB_ACTIVITY", "Invalid tab update.");
    }
    if (
      event.kind === "tab"
        ? !validWebsite(event.website)
        : event.title !== "" || event.website !== ""
    ) {
      failTest(
        400,
        "INVALID_TAB_ACTIVITY",
        "Send the website domain for the active tab.",
      );
    }
    return db
      .prepare(
        `INSERT INTO test_tab_activity
      (attempt_id, event_id, kind, tab_title, website, occurred_at, last_seen_at)
      VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (attempt_id, event_id) DO UPDATE SET last_seen_at = excluded.last_seen_at`,
      )
      .bind(
        link.id,
        event.id,
        event.kind,
        event.title.replace(/[\u0000-\u001f\u007f]/g, " ").trim(),
        event.website,
        Math.min(now, event.occurredAt),
        now,
      );
  });
  await db.batch(statements);
  return Response.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function latestTabActivity(
  db: D1Database,
): Promise<Map<string, ExamTabActivity>> {
  const rows = await db
    .prepare(
      `SELECT a.* FROM test_tab_activity a WHERE a.event_id =
    (SELECT b.event_id FROM test_tab_activity b WHERE b.attempt_id = a.attempt_id
     ORDER BY b.occurred_at DESC, b.last_seen_at DESC, b.event_id DESC LIMIT 1)`,
    )
    .all<TabRow>();
  return new Map(rows.results.map((row) => [row.attempt_id, serialize(row)]));
}

export async function tabActivityHistory(
  db: D1Database,
  attemptId: string,
): Promise<ExamTabActivity[]> {
  const rows = await db
    .prepare(
      "SELECT * FROM test_tab_activity WHERE attempt_id = ? ORDER BY occurred_at DESC, last_seen_at DESC LIMIT 100",
    )
    .bind(attemptId)
    .all<TabRow>();
  return rows.results.map(serialize);
}
