// Admin editor transport types. Exam content and answer keys stay on the server.
import type {
  ExamAsset,
  QuestionOption,
  ReadingPage,
  ReadingQuestionLayout,
} from "@/views/test/types";
export type ServerQuestion = {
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
  correctAnswer?: string;
  acceptedAnswers?: string[];
  explanation?: string;
  reading?: ReadingQuestionLayout;
  writingNotes?: string[];
  listening?: { groupId: string; number: number };
  answerWordLimit?: { min: number; max: number; keyword: string };
};

export type ServerExam = {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  itemCount: number;
  available: boolean;
  unavailableReason?: string;
  section: string;
  level: string;
  source: string;
  timingNote: string;
  assets: ExamAsset[];
  questions: ServerQuestion[];
  accessCode?: string;
  readingPages?: ReadingPage[];
  speakingPairs?: Array<{ id: string; prompt: string; asset: ExamAsset }>;
};
