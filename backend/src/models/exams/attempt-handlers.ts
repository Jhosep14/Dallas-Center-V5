import { randomUUID } from "node:crypto";
import { getDatabase } from "../../db/client";
import {
  type AttemptRow,
  attemptExam,
  finalizeExpired,
  readExamAssetBytes,
  serializeAttempt,
  validateAnswersPayload,
} from "./attempts";
import { readExamEdition } from "./exam-editor";
import { canAccessExam, isSpeakingExam, scoreAnswers } from "./exams";
import {
  TEST_SESSION_LIFETIME_MS,
  checkTestMutation,
  failTest,
  requireTeacherOrDeveloper,
  requireTestSession,
  testErrorResponse,
} from "./session";
import { assignSpeakingPair, speakingStudentKey } from "./speaking-assignments";

async function readJsonObject(
  request: Request,
): Promise<Record<string, unknown>> {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) {
    failTest(415, "JSON_REQUIRED", "Send this request as application/json.");
  }
  const text = await request.text();
  if (text.length > 512 * 1024) {
    failTest(413, "BODY_TOO_LARGE", "This request is too large.");
  }
  try {
    const body = JSON.parse(text || "{}");
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw new Error("Invalid JSON object");
    }
    return body as Record<string, unknown>;
  } catch {
    failTest(400, "INVALID_JSON", "The request body must be a JSON object.");
  }
}

function parseByteRange(
  header: string | null,
  totalLength: number,
): { start: number; end: number } | null | "invalid" {
  if (!header) return null;
  const match = header.match(/^bytes=(\d+)-(\d*)$/);
  if (!match) return "invalid";
  const start = Number(match[1]);
  const end = match[2]
    ? Math.min(Number(match[2]), totalLength - 1)
    : totalLength - 1;
  if (
    !Number.isSafeInteger(start) ||
    !Number.isSafeInteger(end) ||
    start > end ||
    start >= totalLength
  ) {
    return "invalid";
  }
  return { start, end };
}

async function authorizeAttemptActor(request: Request, isPreview: boolean) {
  if (isPreview) {
    const teacher = await requireTeacherOrDeveloper();
    return {
      sessionId: `teacher:${teacher.id}`,
      studentName: teacher.displayName,
      userId: teacher.id,
      isTeacher: true,
      accessCode: null,
      checkMutation: (req: Request) => checkTestMutation(req),
    };
  }
  const session = await requireTestSession(request);
  return {
    sessionId: session.id,
    studentName: session.student_name,
    userId: session.user_id,
    isTeacher: false,
    accessCode: session.access_code,
    checkMutation: (req: Request) => checkTestMutation(req, session),
  };
}

async function readAttemptForActor(
  db: D1Database,
  attemptId: string,
  sessionId: string,
  isPreview: boolean,
) {
  const row = await db
    .prepare(
      "SELECT * FROM test_attempts WHERE id = ? AND session_id = ? AND is_preview = ?",
    )
    .bind(attemptId, sessionId, isPreview ? 1 : 0)
    .first<AttemptRow>();
  if (!row) failTest(404, "ATTEMPT_NOT_FOUND", "This attempt was not found.");
  return finalizeExpired(db, row);
}

export async function handleCreateAttempt(
  request: Request,
  isPreview: boolean,
): Promise<Response> {
  try {
    const actor = await authorizeAttemptActor(request, isPreview);
    actor.checkMutation(request);
    const body = await readJsonObject(request);
    const examId = typeof body.examId === "string" ? body.examId : "";
    if (!isPreview && !canAccessExam(examId, actor.accessCode ?? "")) {
      failTest(
        404,
        "EXAM_NOT_FOUND",
        "This assignment was not found for your exam code.",
      );
    }
    const db = await getDatabase();
    let exam = (await readExamEdition(db, examId))?.exam;
    if (!exam)
      failTest(404, "EXAM_NOT_FOUND", "This assignment was not found.");
    if (exam.available === false) {
      failTest(
        409,
        "EXAM_UNAVAILABLE",
        exam.unavailableReason ?? "This assignment is not available yet.",
      );
    }

    if (!isPreview) {
      const existing = await db
        .prepare(
          "SELECT * FROM test_attempts WHERE session_id = ? AND exam_id = ? AND is_preview = 0",
        )
        .bind(actor.sessionId, exam.id)
        .first<AttemptRow>();
      if (existing) {
        const current = await finalizeExpired(db, existing);
        return Response.json(
          { attempt: serializeAttempt(current, false, "") },
          { status: 200, headers: { "Cache-Control": "no-store" } },
        );
      }
    }

    exam = await assignSpeakingPair(
      db,
      exam,
      speakingStudentKey(actor.userId, actor.sessionId),
      isPreview,
    );
    const now = Date.now();
    const attemptId = randomUUID();
    const deadlineAt =
      now +
      (isSpeakingExam(exam)
        ? TEST_SESSION_LIFETIME_MS
        : exam.durationMinutes * 60 * 1000);
    await db
      .prepare(
        `INSERT INTO test_attempts
         (id, session_id, student_name, user_id, exam_id, is_preview, status, started_at, deadline_at, updated_at, exam_snapshot_json)
         VALUES (?, ?, ?, ?, ?, ?, 'in-progress', ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
      )
      .bind(
        attemptId,
        actor.sessionId,
        actor.studentName,
        actor.userId,
        exam.id,
        isPreview ? 1 : 0,
        now,
        deadlineAt,
        now,
        JSON.stringify(exam),
      )
      .run();

    // A second click in another tab can win the unique student/paper insert.
    const created = isPreview
      ? await readAttemptForActor(db, attemptId, actor.sessionId, true)
      : await db
          .prepare(
            "SELECT * FROM test_attempts WHERE session_id = ? AND exam_id = ? AND is_preview = 0",
          )
          .bind(actor.sessionId, exam.id)
          .first<AttemptRow>();
    if (!created)
      failTest(404, "ATTEMPT_NOT_FOUND", "The attempt could not be opened.");
    return Response.json(
      {
        attempt: serializeAttempt(
          created,
          isPreview,
          isPreview ? "preview/" : "",
        ),
      },
      { status: 201, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function handleGetAttempt(
  request: Request,
  attemptId: string,
  isPreview: boolean,
): Promise<Response> {
  try {
    const actor = await authorizeAttemptActor(request, isPreview);
    const db = await getDatabase();
    const attempt = await readAttemptForActor(
      db,
      attemptId,
      actor.sessionId,
      isPreview,
    );
    return Response.json(
      {
        attempt: serializeAttempt(
          attempt,
          isPreview,
          isPreview ? "preview/" : "",
        ),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function handlePatchAttempt(
  request: Request,
  attemptId: string,
  isPreview: boolean,
): Promise<Response> {
  try {
    const actor = await authorizeAttemptActor(request, isPreview);
    actor.checkMutation(request);
    const body = await readJsonObject(request);
    const db = await getDatabase();
    const attempt = await readAttemptForActor(
      db,
      attemptId,
      actor.sessionId,
      isPreview,
    );
    if (attempt.status !== "in-progress") {
      failTest(
        409,
        "ATTEMPT_FINISHED",
        "This attempt has finished and can no longer be changed.",
      );
    }
    const { answers, flagged } = validateAnswersPayload(body, attempt);
    const now = Date.now();
    await db
      .prepare(
        "UPDATE test_attempts SET answers_json = ?, flagged_json = ?, updated_at = ? WHERE id = ? AND status = 'in-progress' AND deadline_at > ?",
      )
      .bind(
        JSON.stringify(answers),
        JSON.stringify(flagged),
        now,
        attemptId,
        now,
      )
      .run();
    const updated = await readAttemptForActor(
      db,
      attemptId,
      actor.sessionId,
      isPreview,
    );
    return Response.json(
      {
        attempt: serializeAttempt(
          updated,
          isPreview,
          isPreview ? "preview/" : "",
        ),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function handleSubmitAttempt(
  request: Request,
  attemptId: string,
  isPreview: boolean,
): Promise<Response> {
  try {
    const actor = await authorizeAttemptActor(request, isPreview);
    actor.checkMutation(request);
    const body = await readJsonObject(request);
    const db = await getDatabase();
    const attempt = await readAttemptForActor(
      db,
      attemptId,
      actor.sessionId,
      isPreview,
    );

    if (attempt.status === "in-progress") {
      const { answers, flagged } = validateAnswersPayload(body, attempt);
      const exam = attemptExam(attempt);
      if (!exam)
        failTest(404, "EXAM_NOT_FOUND", "This assignment was not found.");
      if (isSpeakingExam(exam))
        failTest(
          409,
          "SPEAKING_TEACHER_CONTROLLED",
          "Your teacher controls the speaking timer.",
        );
      const result = scoreAnswers(exam, answers);
      const now = Date.now();
      await db
        .prepare(
          `UPDATE test_attempts
           SET status = 'submitted', answers_json = ?, flagged_json = ?, updated_at = ?, submitted_at = ?, result_json = ?
           WHERE id = ? AND status = 'in-progress' AND deadline_at > ?`,
        )
        .bind(
          JSON.stringify(answers),
          JSON.stringify(flagged),
          now,
          now,
          JSON.stringify(result),
          attemptId,
          now,
        )
        .run();
    }

    const saved = serializeAttempt(
      await readAttemptForActor(db, attemptId, actor.sessionId, isPreview),
      isPreview,
      isPreview ? "preview/" : "",
    );
    return Response.json(
      { attempt: saved, result: saved.result },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function handleGetAttemptAsset(
  request: Request,
  attemptId: string,
  assetId: string,
  mode: "student" | "preview" | "teacher",
): Promise<Response> {
  try {
    const db = await getDatabase();
    let attempt: AttemptRow;
    if (mode === "teacher") {
      await requireTeacherOrDeveloper();
      const row = await db
        .prepare("SELECT * FROM test_attempts WHERE id = ?")
        .bind(attemptId)
        .first<AttemptRow>();
      if (!row)
        failTest(404, "ATTEMPT_NOT_FOUND", "This attempt was not found.");
      attempt = await finalizeExpired(db, row);
    } else {
      const actor = await authorizeAttemptActor(request, mode === "preview");
      attempt = await readAttemptForActor(
        db,
        attemptId,
        actor.sessionId,
        mode === "preview",
      );
    }

    const exam = attemptExam(attempt);
    if (!exam) failTest(404, "EXAM_NOT_FOUND", "This exam was not found.");
    const asset = exam.assets.find(
      (item) => item.filename === assetId || item.id === assetId,
    );
    if (!asset)
      failTest(404, "ASSET_NOT_FOUND", "This exam asset was not found.");
    return await examAssetResponse(request, asset.filename);
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function examAssetResponse(
  request: Request,
  filename: string,
): Promise<Response> {
  const { data, contentType } = await readExamAssetBytes(filename);
  const range = parseByteRange(request.headers.get("range"), data.length);
  if (range === "invalid") {
    return new Response(null, {
      status: 416,
      headers: {
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes */${data.length}`,
      },
    });
  }

  if (range) {
    const slice = data.subarray(range.start, range.end + 1);
    return new Response(Buffer.from(slice), {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Content-Range": `bytes ${range.start}-${range.end}/${data.length}`,
        "Accept-Ranges": "bytes",
        "Content-Length": String(slice.length),
        "Cache-Control": "no-store",
      },
    });
  }

  return new Response(Buffer.from(data), {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Length": String(data.length),
      "Accept-Ranges": "bytes",
      "Cache-Control": "no-store",
    },
  });
}
