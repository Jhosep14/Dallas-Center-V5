export type QuestionOption = {
  id: string;
  label: string;
};

export type ReadingQuestionLayout = {
  pageId: string;
  number: number;
  keyword: string;
  sentence?: string;
};

export type ReadingPage = {
  id: string;
  set: number;
  part: 3 | 4;
  title: string;
  exampleAnswer: string;
  paragraphs?: Array<
    Array<{ text: string; keyword?: string } | { questionId: string }>
  >;
};

export type ExamAsset = {
  id: string;
  filename: string;
  kind: "image" | "audio";
  contentType: string;
  label: string;
  sourcePage?: number;
  durationSeconds?: number;
  url?: string;
};

export type PublicQuestion = {
  id: string;
  type: "text" | "single" | "long-text" | "colour" | "speaking";
  prompt: string;
  options?: QuestionOption[];
  points: number;
  manualReview?: boolean;
  assetIds?: string[];
  instruction?: string;
  placeholder?: string;
  maxLength?: number;
  minWords?: number;
  maxWords?: number;
  section?: string;
  part?: number;
  targetOptions?: QuestionOption[];
  colourOptions?: QuestionOption[];
  reading?: ReadingQuestionLayout;
  writingNotes?: string[];
  listening?: { groupId: string; number: number };
};

export type ExamSummary = {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  questionCount: number;
  itemCount: number;
  available: boolean;
  unavailableReason?: string;
  section?: string;
  level?: string;
  activeAttemptId?: string | null;
  activeAttemptStatus?: string | null;
  previewAttemptId?: string | null;
};

export type ReviewItem = {
  questionId: string;
  answer: string;
  correct: boolean | null;
  manualReview: boolean;
  earnedPoints: number | null;
  points: number;
  automaticEarnedPoints?: number;
  scoreOverridden?: boolean;
  correctAnswer?: string;
  explanation?: string;
};

export type ExamResult = {
  status: "needs-review" | "graded" | "ungraded";
  earnedPoints: number;
  totalPoints: number;
  automaticEarnedPoints: number;
  automaticPointsAvailable: number;
  manualPointsAvailable: number;
  automaticPercentage: number | null;
  percentage: number | null;
  correctCount: number;
  questionCount: number;
  review: ReviewItem[];
  feedback?: string;
  gradedAt?: string | null;
  gradedBy?: string | null;
};

export type SpeakingTimerState = {
  startedAt: string | null;
  deadlineAt: string | null;
};

export type SerializedAttempt = {
  id: string;
  examId: string;
  title: string;
  studentName: string;
  isPreview: boolean;
  status: "in-progress" | "submitted" | "expired";
  startedAt: string | null;
  deadlineAt: string | null;
  updatedAt: string | null;
  submittedAt: string | null;
  serverTime: number;
  remainingSeconds: number;
  answers: Record<string, string>;
  flagged: string[];
  questions: PublicQuestion[];
  assets: ExamAsset[];
  readingPages?: ReadingPage[];
  speakingTimer?: SpeakingTimerState;
  itemCount: number;
  result?: ExamResult | null;
};

export type TestStatusResponse = {
  name: string;
  serverTime: string;
  hasAccess: boolean;
  studentName: string | null;
  csrfToken: string | null;
  canEditExams: boolean;
  isTeacher: boolean;
  exams: ExamSummary[];
};

export type BrowserActivityState = "focused" | "unfocused" | "hidden";
export type ExamActivityState = BrowserActivityState | "warning";

export type BrowserActivityEvent = {
  state: ExamActivityState;
  occurredAt: number;
};

export type ExamTabActivity = {
  kind: "tab" | "browser-unfocused";
  title: string;
  website: string;
  occurredAt: number;
  lastSeenAt: number;
};

export type TeacherAttemptRow = {
  id: string;
  examId: string;
  studentName: string;
  title: string;
  section?: string;
  status: string;
  gradingStatus: string | null;
  browserState: BrowserActivityState | null;
  activeTab: ExamTabActivity | null;
  lastSeenAt: number | null;
  hiddenCount: number;
  unfocusedCount: number;
  warningCount: number;
  isPreview: boolean;
  startedAt: string | null;
  submittedAt: string | null;
  earnedPoints: number | null;
  totalPoints: number;
  percentage: number | null;
};
