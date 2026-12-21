import { getDatabase } from "../../db/client";
import { getAppSession } from "../../models/auth/session";
import { isExamAccessCode } from "../../models/exams/exams";
import { resolveRequestOrigin } from "../../models/exams/request-origin";
import {
  checkTestMutation,
  createTestSession,
  failTest,
  getTestSession,
  TEST_SESSION_COOKIE,
  testErrorResponse,
  testSessionCookieHeader,
} from "../../models/exams/session";

export async function POST(request: Request) {
  try {
    checkTestMutation(request);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      failTest(400, "INVALID_JSON", "The request body must be a JSON object.");
    }

    const code =
      typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!isExamAccessCode(code)) {
      failTest(
        403,
        "INVALID_ACCESS_CODE",
        "That exam code is incorrect. Check the code from your instructor and try again.",
      );
    }

    const appSession = await getAppSession();
    if (!appSession)
      failTest(
        401,
        "SIGN_IN_REQUIRED",
        "Sign in before entering your exam code.",
      );
    const rawName =
      typeof body.studentName === "string" ? body.studentName.trim() : "";
    const studentName = appSession.displayName;
    if (studentName.length < 2 || studentName.length > 100) {
      failTest(
        400,
        "STUDENT_NAME_REQUIRED",
        "Enter your full name (at least 2 characters) to continue.",
      );
    }

    const existing = await getTestSession(request);
    if (existing) {
      const db = await getDatabase();
      await db
        .prepare("DELETE FROM test_sessions WHERE id = ?")
        .bind(existing.id)
        .run();
    }

    const created = await createTestSession({
      studentName,
      accessCode: code,
      userId: appSession?.id ?? null,
      userAgent: request.headers.get("user-agent") ?? "",
    });

    return Response.json(
      {
        ok: true,
        studentName,
        csrfToken: created.csrfToken,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": testSessionCookieHeader(
            created.token,
            resolveRequestOrigin(request),
          ),
        },
      },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const session = await getTestSession(request);
    checkTestMutation(request, session);
    if (session) {
      const db = await getDatabase();
      await db
        .prepare("DELETE FROM test_sessions WHERE id = ?")
        .bind(session.id)
        .run();
    }
    return Response.json(
      { ok: true },
      {
        status: 200,
        headers: {
          "Cache-Control": "no-store",
          "Set-Cookie": `${TEST_SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
        },
      },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}
