import { exams, type ServerExam, type ServerQuestion } from "./exam-content";
import type {
  ExamResult,
  ExamSummary,
  PublicQuestion,
  ReviewItem,
} from "./types";

export { exams };

export function findExam(id: string): ServerExam | undefined {
  return exams.find((exam) => exam.id === id);
}

export function isSpeakingExam(exam: Pick<ServerExam, "questions">): boolean {
  return exam.questions.some((question) => question.type === "speaking");
}

export function examAccessCode(exam: ServerExam): string {
  return exam.accessCode ?? "A22026";
}

export function isExamAccessCode(code: string): boolean {
  return exams.some((exam) => examAccessCode(exam) === code);
}

export function canAccessExam(examId: string, code: string): boolean {
  const exam = findExam(examId);
  return Boolean(exam && examAccessCode(exam) === code);
}

export function publicQuestion(question: ServerQuestion): PublicQuestion {
  return {
    id: question.id,
    type: question.type,
    prompt: question.prompt,
    points: question.points,
    ...(question.options !== undefined ? { options: question.options } : {}),
    ...(question.manualReview !== undefined
      ? { manualReview: question.manualReview }
      : {}),
    ...(question.assetIds !== undefined ? { assetIds: question.assetIds } : {}),
    ...(question.instruction !== undefined
      ? { instruction: question.instruction }
      : {}),
    ...(question.placeholder !== undefined
      ? { placeholder: question.placeholder }
      : {}),
    ...(question.maxLength !== undefined
      ? { maxLength: question.maxLength }
      : {}),
    ...(question.minWords !== undefined ? { minWords: question.minWords } : {}),
    ...(question.maxWords !== undefined ? { maxWords: question.maxWords } : {}),
    ...(question.section !== undefined ? { section: question.section } : {}),
    ...(question.part !== undefined ? { part: question.part } : {}),
    ...(question.targetOptions !== undefined
      ? { targetOptions: question.targetOptions }
      : {}),
    ...(question.colourOptions !== undefined
      ? { colourOptions: question.colourOptions }
      : {}),
    ...(question.reading !== undefined ? { reading: question.reading } : {}),
    ...(question.writingNotes !== undefined
      ? { writingNotes: question.writingNotes }
      : {}),
    ...(question.listening !== undefined
      ? { listening: question.listening }
      : {}),
  };
}

export function examSummary(exam: ServerExam): ExamSummary {
  return {
    id: exam.id,
    title: exam.title,
    description: exam.description,
    durationMinutes: exam.durationMinutes,
    questionCount: exam.questions.length,
    itemCount: exam.itemCount ?? exam.questions.length,
    available: exam.available ?? true,
    ...(exam.unavailableReason
      ? { unavailableReason: exam.unavailableReason }
      : {}),
    ...(exam.section ? { section: exam.section } : {}),
    ...(exam.level ? { level: exam.level } : {}),
  };
}

function normalizeAnswer(value: string): string {
  return value
    .trim()
    .normalize("NFC")
    .replace(/[‘’ʼ]/g, "'")
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function expandContractions(value: string): string {
  return normalizeAnswer(value)
    .replace(/\b(?:cannot|can't)\b/g, "can not")
    .replace(/\bwon't\b/g, "will not")
    .replace(/\bshan't\b/g, "shall not")
    .replace(/\b([a-z]+)n't\b/g, "$1 not")
    .replace(/^'d\b/g, "would");
}

export function scoreAnswers(
  exam: ServerExam,
  answers: Record<string, string>,
  {
    scores = {},
    automaticScores = {},
    feedback = "",
  }: {
    scores?: Record<string, number>;
    automaticScores?: Record<string, number>;
    feedback?: string;
  } = {},
): ExamResult {
  if (isSpeakingExam(exam))
    return {
      status: "ungraded",
      earnedPoints: 0,
      totalPoints: 0,
      automaticEarnedPoints: 0,
      automaticPointsAvailable: 0,
      manualPointsAvailable: 0,
      automaticPercentage: null,
      percentage: null,
      correctCount: 0,
      questionCount: exam.questions.length,
      review: [],
    };
  const review: ReviewItem[] = exam.questions.map((question) => {
    const answer = answers[question.id] ?? "";
    const accepted =
      question.acceptedAnswers ??
      (question.correctAnswer === undefined ? [] : [question.correctAnswer]);
    const manualReview =
      question.manualReview === true || accepted.length === 0;
    if (manualReview) {
      return {
        questionId: question.id,
        answer,
        correct: null,
        manualReview: true,
        earnedPoints: scores[question.id] ?? null,
        points: question.points ?? 0,
      };
    }
    // In these Cambridge tasks a contraction counts as its expanded words.
    const expanded = expandContractions(answer);
    const wordCount = expanded.split(/\s+/).filter(Boolean).length;
    const limit = question.answerWordLimit;
    const meetsLimit =
      !limit ||
      (wordCount >= limit.min &&
        wordCount <= limit.max &&
        expanded.split(/\s+/).includes(normalizeAnswer(limit.keyword)));
    const automaticCorrect =
      meetsLimit &&
      accepted.some((value) => expandContractions(String(value)) === expanded);
    const automaticEarnedPoints =
      automaticScores[question.id] ?? (automaticCorrect ? question.points : 0);
    const earnedPoints = scores[question.id] ?? automaticEarnedPoints;
    const scoreOverridden = earnedPoints !== automaticEarnedPoints;
    return {
      questionId: question.id,
      answer,
      correct: earnedPoints === question.points,
      manualReview: false,
      earnedPoints,
      points: question.points,
      automaticEarnedPoints,
      ...(scoreOverridden ? { scoreOverridden: true } : {}),
      correctAnswer: String(accepted[0]),
      ...(question.explanation ? { explanation: question.explanation } : {}),
    };
  });

  const earnedPoints = review.reduce(
    (total, row) => total + (row.earnedPoints ?? 0),
    0,
  );
  const totalPoints = review.reduce((total, row) => total + row.points, 0);
  const automaticPointsAvailable = review
    .filter((row) => !row.manualReview)
    .reduce((total, row) => total + row.points, 0);
  const manualPointsAvailable = totalPoints - automaticPointsAvailable;
  const pending = review.some(
    (row) => row.manualReview && row.earnedPoints === null,
  );
  const automaticEarnedPoints = review
    .filter((row) => !row.manualReview)
    .reduce(
      (total, row) =>
        total + (row.automaticEarnedPoints ?? row.earnedPoints ?? 0),
      0,
    );

  return {
    status: pending ? "needs-review" : "graded",
    earnedPoints,
    totalPoints,
    automaticEarnedPoints,
    automaticPointsAvailable,
    manualPointsAvailable,
    automaticPercentage: automaticPointsAvailable
      ? Math.round((automaticEarnedPoints / automaticPointsAvailable) * 100)
      : null,
    percentage:
      pending || !totalPoints
        ? null
        : Math.round((earnedPoints / totalPoints) * 100),
    correctCount: review.filter((row) => row.correct).length,
    questionCount: review.length,
    review,
    ...(feedback ? { feedback } : {}),
  };
}
