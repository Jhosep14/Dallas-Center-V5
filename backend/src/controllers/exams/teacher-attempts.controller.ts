import { getDatabase } from "../../db/client";
import {
  type AttemptRow,
  attemptExam,
  finalizeExpired,
} from "../../models/exams/attempts";
import {
  checkTestMutation,
  failTest,
  requireManagedAttempt,
  requireTeacherOrDeveloper,
  testErrorResponse,
} from "../../models/exams/session";
import { latestTabActivity } from "../../models/exams/tab-tracking";
import type {
  BrowserActivityState,
  ExamResult,
  TeacherAttemptRow,
} from "../../models/exams/types";

const iso = (value: number | null | undefined): string | null =>
  value === null || value === undefined
    ? null
    : new Date(Number(value)).toISOString();

export async function GET() {
  try {
    const actor = await requireTeacherOrDeveloper();
    const db = await getDatabase();
    const rows = await db
      .prepare(
        "SELECT a.* FROM test_attempts a LEFT JOIN enrollments e ON e.user_id=a.user_id LEFT JOIN classes c ON c.id=e.class_id WHERE ?='admin' OR c.teacher_id=? OR (a.is_preview=1 AND a.user_id=?) ORDER BY a.started_at DESC",
      )
      .bind(actor.role, actor.id, actor.id)
      .all<AttemptRow>();

    const activity = await db
      .prepare(
        `SELECT a.attempt_id,
      SUM(CASE WHEN a.state = 'hidden' THEN 1 ELSE 0 END) AS hidden_count,
      SUM(CASE WHEN a.state = 'unfocused' THEN 1 ELSE 0 END) AS unfocused_count,
      SUM(CASE WHEN a.state = 'warning' THEN 1 ELSE 0 END) AS warning_count,
      MAX(a.last_seen_at) AS last_seen_at,
      (SELECT b.state FROM test_browser_activity b WHERE b.attempt_id = a.attempt_id AND b.state IN ('focused', 'unfocused', 'hidden')
        ORDER BY b.occurred_at DESC, b.last_seen_at DESC LIMIT 1) AS browser_state
      FROM test_browser_activity a GROUP BY a.attempt_id`,
      )
      .all<{
        attempt_id: string;
        hidden_count: number;
        unfocused_count: number;
        warning_count: number;
        last_seen_at: number;
        browser_state: BrowserActivityState;
      }>();
    const activeTabs = await latestTabActivity(db);
    const byAttempt = new Map(
      activity.results.map((item) => [item.attempt_id, item]),
    );
    const attempts: TeacherAttemptRow[] = [];
    for (const initial of rows.results) {
      const row = await finalizeExpired(db, initial);
      const exam = attemptExam(row);
      if (!exam) continue;
      const result = row.result_json
        ? (JSON.parse(row.result_json) as ExamResult)
        : null;
      attempts.push({
        id: row.id,
        examId: row.exam_id,
        studentName: row.student_name,
        title: exam.title,
        section: exam.section,
        status: row.status,
        gradingStatus:
          exam.section === "Speaking" ? "ungraded" : (result?.status ?? null),
        browserState: byAttempt.get(row.id)?.browser_state ?? null,
        activeTab: activeTabs.get(row.id) ?? null,
        lastSeenAt: byAttempt.has(row.id)
          ? Number(byAttempt.get(row.id)!.last_seen_at)
          : null,
        hiddenCount: Number(byAttempt.get(row.id)?.hidden_count ?? 0),
        unfocusedCount: Number(byAttempt.get(row.id)?.unfocused_count ?? 0),
        warningCount: Number(byAttempt.get(row.id)?.warning_count ?? 0),
        isPreview: Boolean(row.is_preview),
        startedAt: iso(row.started_at),
        submittedAt: iso(row.submitted_at),
        earnedPoints:
          exam.section === "Speaking" ? null : (result?.earnedPoints ?? null),
        totalPoints:
          exam.section === "Speaking"
            ? 0
            : (result?.totalPoints ??
              exam.questions.reduce((sum, q) => sum + q.points, 0)),
        percentage:
          exam.section === "Speaking" ? null : (result?.percentage ?? null),
      });
    }

    return Response.json(
      { attempts, serverTime: Date.now() },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const actor = await requireTeacherOrDeveloper();
    checkTestMutation(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      failTest(415, "JSON_REQUIRED", "Send the selected test records as JSON.");
    }
    const text = await request.text();
    if (text.length > 12000)
      failTest(413, "BODY_TOO_LARGE", "Select up to 100 records at a time.");
    const body = await Promise.resolve()
      .then(() => JSON.parse(text) as { attemptIds?: unknown } | null)
      .catch(() =>
        failTest(
          400,
          "INVALID_SELECTION",
          "Choose the test records to delete.",
        ),
      );
    const ids = body && !Array.isArray(body) ? body.attemptIds : undefined;
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 100 ||
      ids.some(
        (id) => typeof id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(id),
      ) ||
      new Set(ids).size !== ids.length
    ) {
      failTest(
        400,
        "INVALID_SELECTION",
        "Choose between 1 and 100 different test records.",
      );
    }
    const db = await getDatabase();
    for (const id of ids) await requireManagedAttempt(id);
    // One DELETE is atomic; FK cascades remove the selected records' activity and links.
    const result = await db
      .prepare(
        `DELETE FROM test_attempts WHERE id IN (${ids.map(() => "?").join(",")})`,
      )
      .bind(...ids)
      .run();
    return Response.json(
      { deletedIds: ids, deletedCount: Number(result.meta.changes ?? 0) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}
