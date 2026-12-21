import { getDatabase } from "../../db/client";
import { requireDeveloper } from "../../models/auth/session";
import { editExam, readExamEdition } from "../../models/exams/exam-editor";
import {
  checkTestMutation,
  failTest,
  testErrorResponse,
} from "../../models/exams/session";

type Context = { params: Promise<{ examId: string }> };

async function load(context: Context) {
  if (!(await requireDeveloper()))
    failTest(403, "ADMIN_REQUIRED", "An administrator account is required.");
  const { examId } = await context.params;
  const db = await getDatabase();
  const edition = await readExamEdition(db, examId);
  if (!edition) failTest(404, "EXAM_NOT_FOUND", "Paper not found.");
  return { db, edition };
}

export async function GET(_request: Request, context: Context) {
  try {
    const { edition } = await load(context);
    return Response.json(edition, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    return testErrorResponse(error);
  }
}

export async function PUT(request: Request, context: Context) {
  try {
    const { db, edition } = await load(context);
    checkTestMutation(request);
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      failTest(415, "INVALID_EDIT", "Send the paper as JSON.");
    }
    const body = (await request.json().catch(() => null)) as {
      revision?: unknown;
      exam?: unknown;
    } | null;
    if (!body || body.revision !== edition.revision) {
      failTest(
        409,
        "EDIT_CONFLICT",
        "This paper has changed. Reopen it to review the latest version.",
      );
    }
    const exam = editExam(edition.exam, body.exam);
    const revision = edition.revision + 1;
    const write = await db
      .prepare(
        `INSERT INTO test_exam_edits (exam_id, revision, content_json)
      VALUES (?, ?, ?) ON CONFLICT (exam_id) DO UPDATE SET revision = excluded.revision,
      content_json = excluded.content_json WHERE test_exam_edits.revision = ?`,
      )
      .bind(exam.id, revision, JSON.stringify(exam), edition.revision)
      .run();
    if (!write.meta.changes)
      failTest(
        409,
        "EDIT_CONFLICT",
        "Another administrator saved first. Reopen the paper.",
      );
    return Response.json(
      { exam, revision },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    return testErrorResponse(error);
  }
}
