import type { ServerExam, ServerQuestion } from "./exam-content";
import { findExam } from "./exams";
import { failTest } from "./session";

export async function readExamEdition(db: D1Database, id: string) {
  const original = findExam(id);
  if (!original) return null;
  const edit = await db
    .prepare(
      "SELECT revision, content_json FROM test_exam_edits WHERE exam_id = ?",
    )
    .bind(id)
    .first<{ revision: number; content_json: string }>();
  return {
    revision: Number(edit?.revision ?? 0),
    exam: edit ? (JSON.parse(edit.content_json) as ServerExam) : original,
  };
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    failTest(400, "INVALID_EDIT", "The exam form is incomplete.");
  }
  return value as Record<string, unknown>;
}

function field(
  value: unknown,
  label: string,
  max: number,
  required = true,
): string {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  ) {
    failTest(
      400,
      "INVALID_EDIT",
      `Check the ${label} field (maximum ${max} characters).`,
    );
  }
  return value.trim();
}

function integer(value: unknown, label: string, max: number): number {
  if (
    typeof value !== "number" ||
    !Number.isInteger(value) ||
    value < 1 ||
    value > max
  ) {
    failTest(
      400,
      "INVALID_EDIT",
      `${label} must be a whole number from 1 to ${max}.`,
    );
  }
  return value;
}

function editQuestion(
  original: ServerQuestion,
  input: unknown,
): ServerQuestion {
  const q = record(input);
  if (original.id !== q.id)
    failTest(
      400,
      "INVALID_EDIT",
      "The question order has changed. Reload the paper.",
    );
  const updated = {
    ...original,
    prompt: field(q.prompt, "question", 4000),
    instruction: field(q.instruction ?? "", "instructions", 8000, false),
    points: original.type === "speaking" ? 0 : integer(q.points, "Points", 100),
  };
  if (original.reading) {
    const layout = record(q.reading);
    const keyword = field(layout.keyword, "word given", 60).toUpperCase();
    const sentence =
      original.reading.sentence === undefined
        ? undefined
        : field(layout.sentence, "second sentence", 4000);
    const gapText = sentence ?? updated.prompt;
    if (gapText.split("{{gap}}").length !== 2) {
      failTest(
        400,
        "INVALID_EDIT",
        "Keep exactly one {{gap}} marker for the answer field.",
      );
    }
    updated.reading = {
      ...original.reading,
      keyword,
      ...(sentence === undefined ? {} : { sentence }),
    };
    if (original.answerWordLimit)
      updated.answerWordLimit = { ...original.answerWordLimit, keyword };
  }
  if (original.type === "speaking") return { ...updated, manualReview: false };
  if (original.manualReview) return updated;
  if (original.type === "single") {
    const options = q.options;
    if (
      !Array.isArray(options) ||
      options.length !== original.options?.length
    ) {
      failTest(400, "INVALID_EDIT", "Include every answer choice.");
    }
    updated.options = original.options.map((option, index) => {
      const entry = record(options[index]);
      if (entry.id !== option.id)
        failTest(400, "INVALID_EDIT", "An answer choice is invalid.");
      return { ...option, label: field(entry.label, "choice", 1000) };
    });
    if (!updated.options.some((option) => option.id === q.correctAnswer)) {
      failTest(400, "INVALID_EDIT", "Select one of the listed answers.");
    }
    updated.correctAnswer = String(q.correctAnswer);
    delete updated.acceptedAnswers;
  } else {
    const answers =
      q.acceptedAnswers ??
      (typeof q.correctAnswer === "string" ? [q.correctAnswer] : []);
    if (
      !Array.isArray(answers) ||
      answers.length === 0 ||
      answers.length > 30
    ) {
      failTest(
        400,
        "INVALID_EDIT",
        "Provide between 1 and 30 accepted answers.",
      );
    }
    updated.acceptedAnswers = [
      ...new Set(
        answers.map((answer) => field(answer, "accepted answer", 500)),
      ),
    ];
    updated.correctAnswer = updated.acceptedAnswers[0];
  }
  return updated;
}

export function editExam(current: ServerExam, input: unknown): ServerExam {
  const data = record(input);
  const questions = data.questions;
  if (
    !Array.isArray(questions) ||
    questions.length !== current.questions.length
  ) {
    failTest(400, "INVALID_EDIT", "Include every question in this paper.");
  }
  const editedQuestions = current.questions.map((q, i) =>
    editQuestion(q, questions[i]),
  );
  const matchingGroups = new Map<string, ServerQuestion>();
  for (const question of editedQuestions) {
    if (question.listening && !matchingGroups.has(question.listening.groupId))
      matchingGroups.set(question.listening.groupId, question);
  }
  return {
    ...current,
    title: field(data.title, "paper title", 150),
    durationMinutes:
      current.section === "Speaking"
        ? 1
        : integer(data.durationMinutes, "Time limit", 240),
    questions: editedQuestions.map((question) => {
      const shared =
        question.listening && matchingGroups.get(question.listening.groupId);
      return shared
        ? {
            ...question,
            options: shared.options,
            instruction: shared.instruction,
          }
        : question;
    }),
  };
}
