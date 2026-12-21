export type DeepQuestion = {
  id: string;
  prompt: string;
  options: [string, string];
  correctIndex: 0 | 1;
  level: "A1" | "A1+" | "A2" | "A2+" | "B1" | "B1+" | "B2" | "B2+";
  progressionUnit?: number;
  blockId?: number;
  sourceUnitId?: string;
  sourceRefs?: Array<Record<string, unknown>>;
};

import { emptyDeep } from "@/views/games/empty-content";

export const deepVocabularyQuestionsByLevel =
  emptyDeep.content.questionsByLevel;
export const deepVocabularyQuestions: DeepQuestion[] =
  deepVocabularyQuestionsByLevel["A2"];
