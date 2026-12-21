export type SpellingBeePuzzle = {
  centerLetter: string;
  outerLetters: string[];
  validWords: string[];
  wordHints?: string[];
  pangram: string;
  timeLimitSeconds?: number;
  boardMode?: string;
  progressionUnit?: number;
  blockId?: number;
  sourceUnitId?: string;
  sourceRefs?: Array<Record<string, unknown>>;
};

import { emptySpellingBee } from "@/views/games/empty-content";

export const spellingBeePuzzle: SpellingBeePuzzle =
  emptySpellingBee.content.puzzle;
