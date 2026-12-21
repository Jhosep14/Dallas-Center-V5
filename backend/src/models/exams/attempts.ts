import { readFile } from "node:fs/promises";
import path from "node:path";
import { runtimeBinding } from "../../db/client";
import { rows } from "../../db/queries";
import type { ServerExam } from "./exam-content";
import {
  examSummary,
  findExam,
  isSpeakingExam,
  publicQuestion,
  scoreAnswers,
} from "./exams";
import { failTest } from "./session";
import type { ExamResult, SerializedAttempt } from "./types";

export type AttemptRow = {
  id: string;
  session_id: string;
  student_name: string;
  user_id: string | null;
  exam_id: string;
  is_preview: number;
  status: "in-progress" | "submitted" | "expired";
  started_at: number;
  deadline_at: number;
  updated_at: number;
  submitted_at: number | null;
  answers_json: string;
  flagged_json: string;
  result_json: string | null;
  exam_snapshot_json: string | null;
  speaking_started_at?: number | null;
};

export function attemptExam(
  row: Pick<AttemptRow, "exam_snapshot_json" | "exam_id">,
) {
  return row.exam_snapshot_json
    ? (JSON.parse(row.exam_snapshot_json) as ServerExam)
    : findExam(row.exam_id);
}

// Load only the permitted exam IDs in catalogue order. Existing attempts
// retain their snapshots, even after the instructor edits the current edition.
export async function examStatusRows(
  visible: ServerExam[],
  sessionId: string | null,
  previewSessionId: string | null,
) {
  if (!visible.length) return [];
  const records = await rows<
    Pick<AttemptRow, "exam_id" | "exam_snapshot_json"> & {
      id: string | null;
      status: AttemptRow["status"] | null;
      preview_id: string | null;
    }
  >(
    `SELECT exam.value AS exam_id, a.id, a.status,
       CASE WHEN a.id IS NULL THEN edit.content_json ELSE a.exam_snapshot_json END AS exam_snapshot_json,
       (SELECT id FROM test_attempts WHERE session_id=? AND exam_id=exam.value
         AND is_preview=1 AND status='in-progress' ORDER BY started_at DESC LIMIT 1) AS preview_id
     FROM json_each(?) exam
     LEFT JOIN test_attempts a ON a.id=(
       SELECT id FROM test_attempts WHERE session_id=? AND exam_id=exam.value
         AND is_preview=0 ORDER BY started_at DESC LIMIT 1)
     LEFT JOIN test_exam_edits edit ON edit.exam_id=exam.value
     ORDER BY exam.key`,
    previewSessionId,
    JSON.stringify(visible.map((exam) => exam.id)),
    sessionId,
  );
  return records.map((record, index) => ({
    ...examSummary(attemptExam(record) ?? visible[index]),
    activeAttemptId: record.id,
    activeAttemptStatus: record.status,
    previewAttemptId: record.preview_id,
  }));
}

const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".m4a": "audio/mp4",
  ".wav": "audio/wav",
  ".pdf": "application/pdf",
};

const iso = (value: number | null | undefined): string | null =>
  value === null || value === undefined
    ? null
    : new Date(Number(value)).toISOString();

export async function finalizeExpired(
  db: D1Database,
  row: AttemptRow,
): Promise<AttemptRow> {
  const paper = attemptExam(row);
  if (paper && isSpeakingExam(paper) && row.speaking_started_at == null)
    return row;
  const now = Date.now();
  if (row.status === "in-progress" && now >= Number(row.deadline_at)) {
    const exam = attemptExam(row);
    if (!exam) return row;
    const result = scoreAnswers(
      exam,
      JSON.parse(row.answers_json) as Record<string, string>,
    );
    await db
      .prepare(
        "UPDATE test_attempts SET status = 'expired', submitted_at = ?, updated_at = ?, result_json = ? WHERE id = ? AND status = 'in-progress' AND deadline_at <= ?",
      )
      .bind(now, now, JSON.stringify(result), row.id, now)
      .run();
    const updated = await db
      .prepare("SELECT * FROM test_attempts WHERE id = ?")
      .bind(row.id)
      .first<AttemptRow>();
    return updated ?? row;
  }
  return row;
}

export function serializeAttempt(
  row: AttemptRow,
  includeAnswerKeys = false,
  assetNamespace: "" | "preview/" | "teacher/" = row.is_preview
    ? "preview/"
    : "",
): SerializedAttempt {
  const exam = attemptExam(row);
  if (!exam) {
    failTest(404, "EXAM_NOT_FOUND", "This exam was not found.");
  }
  const completed = row.status !== "in-progress";
  const result =
    completed && isSpeakingExam(exam)
      ? scoreAnswers(exam, {})
      : completed && row.result_json
        ? (JSON.parse(row.result_json) as ExamResult)
        : null;
  if (result && !includeAnswerKeys) {
    result.review = result.review.map((item) => {
      const copy = { ...item };
      delete copy.correctAnswer;
      delete copy.explanation;
      return copy;
    });
  }
  return {
    id: row.id,
    examId: row.exam_id,
    title: exam.title,
    studentName: row.student_name,
    isPreview: Boolean(row.is_preview),
    status: row.status,
    startedAt: iso(row.started_at),
    deadlineAt: iso(row.deadline_at),
    updatedAt: iso(row.updated_at),
    submittedAt: iso(row.submitted_at),
    serverTime: Date.now(),
    remainingSeconds: Math.max(
      0,
      Math.ceil((Number(row.deadline_at) - Date.now()) / 1000),
    ),
    answers: JSON.parse(row.answers_json) as Record<string, string>,
    flagged: JSON.parse(row.flagged_json) as string[],
    questions: exam.questions.map((question) =>
      question.type === "speaking"
        ? { ...publicQuestion(question), points: 0, manualReview: false }
        : publicQuestion(question),
    ),
    ...(isSpeakingExam(exam)
      ? {
          speakingTimer: {
            startedAt: iso(row.speaking_started_at),
            deadlineAt:
              row.speaking_started_at == null ? null : iso(row.deadline_at),
          },
        }
      : {}),
    ...(exam.readingPages ? { readingPages: exam.readingPages } : {}),
    assets: (exam.assets ?? []).map((asset) => ({
      ...asset,
      url: `/api/test/${assetNamespace}attempts/${row.id}/assets/${encodeURIComponent(asset.id ?? asset.filename)}`,
    })),
    itemCount: exam.itemCount ?? exam.questions.length,
    ...(completed ? { result } : {}),
  };
}

export function validateAnswersPayload(
  body: Record<string, unknown>,
  current: AttemptRow,
): { answers: Record<string, string>; flagged: string[] } {
  const exam = attemptExam(current);
  if (!exam) failTest(404, "EXAM_NOT_FOUND", "This assignment was not found.");
  let answers = JSON.parse(current.answers_json) as Record<string, string>;
  let flagged = JSON.parse(current.flagged_json) as string[];

  if (body.answers !== undefined) {
    if (
      !body.answers ||
      typeof body.answers !== "object" ||
      Array.isArray(body.answers)
    ) {
      failTest(
        400,
        "INVALID_ANSWERS",
        "Answers must be an object keyed by question ID.",
      );
    }
    for (const [id, answer] of Object.entries(
      body.answers as Record<string, unknown>,
    )) {
      const question = exam.questions.find((item) => item.id === id);
      const maximum = 20_000;
      if (
        !question ||
        typeof answer !== "string" ||
        answer.length > maximum ||
        (question.type === "speaking" &&
          answer !== "" &&
          answer !== "Speaking task completed") ||
        (question.type === "single" &&
          answer !== "" &&
          !question.options?.some((option) => option.id === answer))
      ) {
        failTest(
          400,
          "INVALID_ANSWER",
          "An answer has an invalid question ID or value.",
        );
      }
      if (question.type === "colour" && answer !== "") {
        const [target, colour, extra] = answer.split("|");
        const valid = (
          options: Array<{ id: string } | string> | undefined,
          value: string,
        ) =>
          options?.some(
            (option) =>
              (typeof option === "string" ? option : option.id) === value,
          );
        if (
          extra !== undefined ||
          !valid(question.targetOptions, target) ||
          !valid(question.colourOptions, colour)
        ) {
          failTest(
            400,
            "INVALID_ANSWER",
            "Choose a valid picture item and colour.",
          );
        }
      }
    }
    answers = { ...answers, ...(body.answers as Record<string, string>) };
    const usedLetters = new Map<string, Set<string>>();
    for (const question of exam.questions) {
      if (!question.listening || !answers[question.id]) continue;
      const group = question.listening.groupId;
      const letters = usedLetters.get(group) ?? new Set<string>();
      if (letters.has(answers[question.id]))
        failTest(
          400,
          "DUPLICATE_LISTENING_LETTER",
          "Use each letter only once in this listening task.",
        );
      letters.add(answers[question.id]);
      usedLetters.set(group, letters);
    }
  }

  if (body.flagged !== undefined) {
    if (
      !Array.isArray(body.flagged) ||
      body.flagged.length > exam.questions.length ||
      body.flagged.some(
        (id) =>
          typeof id !== "string" ||
          !exam.questions.some((question) => question.id === id),
      )
    ) {
      failTest(
        400,
        "INVALID_FLAGS",
        "Flagged questions must be valid question IDs.",
      );
    }
    flagged = [...new Set(body.flagged as string[])];
  }

  return { answers, flagged };
}

export async function readExamAssetBytes(
  filename: string,
): Promise<{ data: Uint8Array; contentType: string }> {
  if (!filename || /[/\\]/.test(filename) || filename.startsWith(".")) {
    failTest(404, "ASSET_NOT_FOUND", "This exam asset was not found.");
  }
  const contentType =
    MIME[path.extname(filename).toLowerCase()] ?? "application/octet-stream";

  // Check Cloudflare R2 bucket first when running on Workers
  const bucket = await runtimeBinding<R2Bucket>("PROTECTED_CONTENT");
  if (bucket && typeof bucket.get === "function") {
    const object = await bucket.get(`test-assets/${filename}`);
    if (object) {
      const buffer = await object.arrayBuffer();
      return { data: new Uint8Array(buffer), contentType };
    }
  }

  // Fallback to local private-exam-assets directory
  const localPath = path.join(
    process.cwd(),
    ".local",
    "files",
    "exams",
    filename,
  );
  const data = await readFile(/*turbopackIgnore: true*/ localPath);
  return { data: new Uint8Array(data), contentType };
}
