import { getDatabase } from "../../db/client";
import {
  type AttemptRow,
  attemptExam,
  finalizeExpired,
  serializeAttempt,
} from "../../models/exams/attempts";
import { isSpeakingExam, scoreAnswers } from "../../models/exams/exams";
import {
  checkTestMutation,
  failTest,
  requireManagedAttempt,
  requireTeacherOrDeveloper,
  testErrorResponse,
} from "../../models/exams/session";
import type { ExamResult } from "../../models/exams/types";

type RouteContext = { params: Promise<{ attemptId: string }> };

async function gradeHandler(request: Request, context: RouteContext) {
  try {
    const teacher = await requireTeacherOrDeveloper();
    checkTestMutation(request);
    const body = (await request.json().catch(() => null)) as Record<
      string,
      unknown
    > | null;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      failTest(400, "INVALID_JSON", "The request body must be a JSON object.");
    }

    const { attemptId } = await context.params;
    await requireManagedAttempt(attemptId);
    const db = await getDatabase();
    const initial = await db
      .prepare("SELECT * FROM test_attempts WHERE id = ?")
      .bind(attemptId)
      .first<AttemptRow>();
    if (!initial)
      failTest(404, "ATTEMPT_NOT_FOUND", "This attempt was not found.");
    const row = await finalizeExpired(db, initial);
    if (row.status === "in-progress") {
      failTest(
        409,
        "ATTEMPT_IN_PROGRESS",
        "An assignment must finish before it can be graded.",
      );
    }

    const exam = attemptExam(row);
    if (!exam)
      failTest(404, "EXAM_NOT_FOUND", "This assignment was not found.");
    if (isSpeakingExam(exam))
      failTest(
        400,
        "SPEAKING_NOT_SCORED",
        "Speaking has no points or grades in this system.",
      );
    const previous = row.result_json
      ? (JSON.parse(row.result_json) as ExamResult)
      : null;

    if (
      !body.scores ||
      typeof body.scores !== "object" ||
      Array.isArray(body.scores)
    ) {
      failTest(400, "INVALID_SCORES", "Provide an object of question scores.");
    }

    const scores: Record<string, number> = Object.fromEntries(
      (previous?.review ?? [])
        .filter(
          (item) =>
            (item.manualReview || item.scoreOverridden) &&
            item.earnedPoints !== null,
        )
        .map((item) => [item.questionId, item.earnedPoints as number]),
    );
    // Keep the original automatic marks, including on attempts graded before a key fix.
    const automaticScores = Object.fromEntries(
      (previous?.review ?? [])
        .filter((item) => !item.manualReview && item.earnedPoints !== null)
        .map((item) => [
          item.questionId,
          item.automaticEarnedPoints ?? (item.earnedPoints as number),
        ]),
    );

    for (const [id, score] of Object.entries(
      body.scores as Record<string, unknown>,
    )) {
      const question = exam.questions.find((q) => q.id === id);
      if (
        !question ||
        typeof score !== "number" ||
        !Number.isFinite(score) ||
        score < 0 ||
        score > question.points
      ) {
        failTest(
          400,
          "INVALID_SCORE",
          "Exercise scores must be between zero and the question maximum.",
        );
      }
      scores[id] = score;
    }

    const feedback =
      body.feedback === undefined ? (previous?.feedback ?? "") : body.feedback;
    if (typeof feedback !== "string" || feedback.length > 4000) {
      failTest(
        400,
        "INVALID_FEEDBACK",
        "Feedback must be text of at most 4,000 characters.",
      );
    }

    const result = {
      ...scoreAnswers(
        exam,
        JSON.parse(row.answers_json) as Record<string, string>,
        { scores, automaticScores, feedback },
      ),
      gradedAt: new Date().toISOString(),
      gradedBy: teacher.displayName,
    };

    const now = Math.max(Date.now(), Number(row.updated_at) + 1);
    const change = await db
      .prepare(
        "UPDATE test_attempts SET result_json = ?, updated_at = ? WHERE id = ? AND updated_at = ?",
      )
      .bind(JSON.stringify(result), now, row.id, row.updated_at)
      .run();
    if (!change.meta.changes)
      failTest(
        409,
        "GRADE_CHANGED",
        "This record changed while saving. Reopen the review and try again.",
      );

    const updated = await db
      .prepare("SELECT * FROM test_attempts WHERE id = ?")
      .bind(row.id)
      .first<AttemptRow>();
    const saved = serializeAttempt(updated ?? row, true, "teacher/");
    return Response.json(
      { attempt: saved, result: saved.result },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  return gradeHandler(request, context);
}

export async function PATCH(request: Request, context: RouteContext) {
  return gradeHandler(request, context);
}
