import { getDatabase } from "../../db/client";
import {
  checkTestMutation,
  failTest,
  requireTestSession,
  testErrorResponse,
} from "../../models/exams/session";
import type { ExamActivityState } from "../../models/exams/types";

export async function POST(
  request: Request,
  context: { params: Promise<{ attemptId: string }> },
) {
  try {
    const session = await requireTestSession(request);
    checkTestMutation(request, session);
    const { attemptId } = await context.params;
    const db = await getDatabase();
    const attempt = await db
      .prepare(
        "SELECT status, started_at, deadline_at FROM test_attempts WHERE id = ? AND session_id = ? AND is_preview = 0",
      )
      .bind(attemptId, session.id)
      .first<{ status: string; started_at: number; deadline_at: number }>();
    if (!attempt)
      failTest(404, "ATTEMPT_NOT_FOUND", "This attempt was not found.");
    const now = Date.now();
    if (
      attempt.status !== "in-progress" ||
      Number(attempt.deadline_at) <= now
    ) {
      failTest(409, "ATTEMPT_FINISHED", "This attempt has finished.");
    }
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      failTest(415, "JSON_REQUIRED", "Send activity as JSON.");
    }
    const text = await request.text();
    if (text.length > 16000)
      failTest(413, "BODY_TOO_LARGE", "Too many activity updates.");
    const body = await Promise.resolve()
      .then(() => JSON.parse(text) as { events?: unknown } | null)
      .catch(() =>
        failTest(400, "INVALID_ACTIVITY", "Invalid activity update."),
      );
    if (
      !body ||
      !Array.isArray(body.events) ||
      body.events.length < 1 ||
      body.events.length > 51
    ) {
      failTest(
        400,
        "INVALID_ACTIVITY",
        "Send between 1 and 51 activity updates.",
      );
    }
    const states: ExamActivityState[] = [
      "focused",
      "unfocused",
      "hidden",
      "warning",
    ];
    const statements = body.events.map((value: unknown) => {
      if (!value || typeof value !== "object")
        failTest(400, "INVALID_ACTIVITY", "Invalid activity update.");
      const event = value as Record<string, unknown>;
      if (
        typeof event.id !== "string" ||
        !/^[A-Za-z0-9_-]{1,80}$/.test(event.id) ||
        !states.includes(event.state as ExamActivityState) ||
        typeof event.occurredAt !== "number" ||
        !Number.isSafeInteger(event.occurredAt) ||
        event.occurredAt < Number(attempt.started_at) - 5000 ||
        event.occurredAt > now + 10000
      ) {
        failTest(400, "INVALID_ACTIVITY", "Invalid activity update.");
      }
      return db
        .prepare(
          `INSERT INTO test_browser_activity (attempt_id, event_id, state, occurred_at, last_seen_at)
        VALUES (?, ?, ?, ?, ?) ON CONFLICT (attempt_id, event_id) DO UPDATE SET last_seen_at = excluded.last_seen_at`,
        )
        .bind(
          attemptId,
          event.id,
          event.state,
          Math.min(event.occurredAt, now),
          now,
        );
    });
    await db.batch(statements);
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}
