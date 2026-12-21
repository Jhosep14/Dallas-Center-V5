export type WordlePuzzle = {
  targetWord: string;
  wordLength: number;
  maxGuesses: number;
  hints: [string, string, string];
  semanticHint?: string;
  progressionUnit?: number;
  blockId?: number;
  sourceUnitId?: string;
  sourceRefs?: Array<Record<string, unknown>>;
};

import { emptyWordle } from "@/views/games/empty-content";

export const wordlePuzzle: WordlePuzzle = emptyWordle.content.puzzle;
export const wordlePuzzles: WordlePuzzle[] = emptyWordle.content.puzzles;
