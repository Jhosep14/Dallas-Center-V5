import { createHash, randomBytes } from "node:crypto";
import { getDatabase } from "../../db/client";
import { cookies } from "../../middleware/request-context";
import { getAppSession } from "../auth/session";
import { resolveRequestOrigin } from "./request-origin";

export const TEST_SESSION_COOKIE = "dg-test-session";
export const TEST_SESSION_LIFETIME_MS = 6 * 60 * 60 * 1000;

export class HttpTestError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function failTest(status: number, code: string, message: string): never {
  throw new HttpTestError(status, code, message);
}

export function testErrorResponse(error: unknown): Response {
  if (error instanceof HttpTestError) {
    return Response.json(
      { error: { code: error.code, message: error.message } },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }
  console.error("Test route error:", error);
  return Response.json(
    {
      error: {
        code: "INTERNAL_ERROR",
        message:
          "The exam server could not complete this request. Please try again.",
      },
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}

export type TestSessionRow = {
  id: string;
  student_name: string;
  access_code: string;
  user_id: string | null;
  csrf_token: string;
  ua_hash: string;
  expires_at: number;
  created_at: number;
};

export function digest(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

function parseCookies(header: string | null): Record<string, string> {
  if (!header) return {};
  const entries: Array<[string, string]> = [];
  for (const part of header.split(";")) {
    const idx = part.indexOf("=");
    if (idx < 0) continue;
    entries.push([part.slice(0, idx).trim(), part.slice(idx + 1).trim()]);
  }
  return Object.fromEntries(entries);
}

export async function getTestSession(
  request?: Request,
): Promise<TestSessionRow | null> {
  let token: string | undefined;
  let userAgent = "";
  if (request) {
    token = parseCookies(request.headers.get("cookie"))[TEST_SESSION_COOKIE];
    userAgent = request.headers.get("user-agent") ?? "";
  } else {
    token = (await cookies()).get(TEST_SESSION_COOKIE)?.value;
  }

  const account = await getAppSession();
  if (!account) return null;
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const db = await getDatabase();
  const session = await db
    .prepare("SELECT * FROM test_sessions WHERE id = ?")
    .bind(digest(token))
    .first<TestSessionRow>();

  if (
    !session ||
    session.user_id !== account.id ||
    Number(session.expires_at) <= Date.now()
  )
    return null;
  if (request && session.ua_hash !== digest(userAgent)) return null;
  return session;
}

export async function requireTestSession(
  request: Request,
): Promise<TestSessionRow> {
  const session = await getTestSession(request);
  if (!session) {
    failTest(
      401,
      "ACCESS_CODE_REQUIRED",
      "Enter the exam access code to continue.",
    );
  }
  return session;
}

export function randomBase64Url(byteLength: number): string {
  const bytes = randomBytes(byteLength);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}

export async function createTestSession(params: {
  studentName: string;
  accessCode: string;
  userId: string | null;
  userAgent: string;
}) {
  const db = await getDatabase();
  const token = randomBase64Url(32);
  const csrfToken = randomBase64Url(24);
  const now = Date.now();
  const expiresAt = now + TEST_SESSION_LIFETIME_MS;
  const id = digest(token);
  const uaHash = digest(params.userAgent);

  await db
    .prepare(
      `INSERT INTO test_sessions (id, student_name, access_code, user_id, csrf_token, ua_hash, expires_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      params.studentName,
      params.accessCode,
      params.userId,
      csrfToken,
      uaHash,
      expiresAt,
      now,
    )
    .run();

  return { token, csrfToken, expiresAt, id };
}

export function testSessionCookieHeader(
  token: string,
  baseUrl: string,
  maxAgeSeconds = TEST_SESSION_LIFETIME_MS / 1000,
): string {
  const isHttps = baseUrl.startsWith("https://");
  return `${TEST_SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}${isHttps ? "; Secure" : ""}`;
}

export function checkTestMutation(
  request: Request,
  session?: TestSessionRow | null,
): void {
  const url = new URL(request.url);
  const hostHeader = request.headers.get("host");
  const allowedOrigins = new Set([
    url.origin,
    resolveRequestOrigin(request),
    ...(hostHeader ? [`http://${hostHeader}`, `https://${hostHeader}`] : []),
    ...(process.env.NEXT_PUBLIC_SITE_URL
      ? [process.env.NEXT_PUBLIC_SITE_URL.trim().replace(/\/$/, "")]
      : []),
  ]);
  const originHeader = request.headers.get("origin");
  if (originHeader && !allowedOrigins.has(originHeader)) {
    failTest(
      403,
      "ORIGIN_REJECTED",
      "The request must come from this exam website.",
    );
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    failTest(
      403,
      "ORIGIN_REJECTED",
      "The request must come from this exam website.",
    );
  }
  if (session && request.headers.get("x-csrf-token") !== session.csrf_token) {
    failTest(403, "CSRF_REJECTED", "Refresh the page and try again.");
  }
}

export async function requireTeacherOrDeveloper() {
  const appSession = await getAppSession();
  if (!appSession) {
    failTest(
      401,
      "SIGN_IN_REQUIRED",
      "Sign in with an instructor account to continue.",
    );
  }
  if (appSession.role !== "teacher" && appSession.role !== "admin") {
    failTest(403, "ROLE_REQUIRED", "Teacher or developer access is required.");
  }
  return appSession;
}

export async function requireManagedAttempt(attemptId: string) {
  const actor = await requireTeacherOrDeveloper();
  if (actor.role === "admin") return;
  const db = await getDatabase();
  const owned = await db
    .prepare(
      `SELECT a.id FROM test_attempts a LEFT JOIN enrollments e ON e.user_id=a.user_id LEFT JOIN classes c ON c.id=e.class_id WHERE a.id=? AND (c.teacher_id=? OR (a.is_preview=1 AND a.user_id=?))`,
    )
    .bind(attemptId, actor.id, actor.id)
    .first();
  if (!owned)
    failTest(
      403,
      "CLASS_REQUIRED",
      "This exam attempt is not in your assigned classes.",
    );
}
