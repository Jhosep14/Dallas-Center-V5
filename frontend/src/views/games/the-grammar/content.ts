export type SyntaxSentence = {
  id: string;
  sentence: string;
  isValid: boolean;
  errorText?: string;
  correction?: string;
  correctedSentence?: string;
  grammarTopic?: string;
  explanation?: string;
  level?: "A1" | "A1+" | "A2" | "A2+" | "B1" | "B1+" | "B2" | "B2+";
  progressionUnit?: number;
  blockId?: number;
  sourceUnitId?: string;
  sourceRefs?: Array<Record<string, unknown>>;
};

import { emptySyntax } from "@/views/games/empty-content";

export const syntaxSentences: SyntaxSentence[] = emptySyntax.content.sentences;
