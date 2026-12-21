import { getDatabase } from "../../db/client";
import {
  type AttemptRow,
  finalizeExpired,
  serializeAttempt,
} from "../../models/exams/attempts";
import {
  checkTestMutation,
  failTest,
  requireManagedAttempt,
  requireTeacherOrDeveloper,
  testErrorResponse,
} from "../../models/exams/session";
import { tabActivityHistory } from "../../models/exams/tab-tracking";
import type { ExamActivityState } from "../../models/exams/types";

type RouteContext = { params: Promise<{ attemptId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireTeacherOrDeveloper();
    const { attemptId } = await context.params;
    await requireManagedAttempt(attemptId);
    const db = await getDatabase();
    const initial = await db
      .prepare("SELECT * FROM test_attempts WHERE id = ?")
      .bind(attemptId)
      .first<AttemptRow>();
    if (!initial)
      failTest(404, "ATTEMPT_NOT_FOUND", "This attempt was not found.");
    const attempt = await finalizeExpired(db, initial);
    const events = await db
      .prepare(
        "SELECT state, occurred_at FROM test_browser_activity WHERE attempt_id = ? ORDER BY occurred_at DESC LIMIT 100",
      )
      .bind(attemptId)
      .all<{ state: ExamActivityState; occurred_at: number }>();
    const tabActivity = await tabActivityHistory(db, attemptId);
    return Response.json(
      {
        attempt: serializeAttempt(attempt, true, "teacher/"),
        tabActivity,
        activity: events.results.map((event) => ({
          state: event.state,
          occurredAt: Number(event.occurred_at),
        })),
      },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    await requireTeacherOrDeveloper();
    checkTestMutation(request);
    const { attemptId } = await context.params;
    await requireManagedAttempt(attemptId);
    const db = await getDatabase();
    // Activity and extension links reference this row with ON DELETE CASCADE.
    // A single statement removes the record atomically, including a live attempt.
    const result = await db
      .prepare("DELETE FROM test_attempts WHERE id = ?")
      .bind(attemptId)
      .run();
    if (!result.meta.changes)
      failTest(
        404,
        "ATTEMPT_NOT_FOUND",
        "This test record has already been removed.",
      );
    return Response.json(
      { deletedId: attemptId },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}
