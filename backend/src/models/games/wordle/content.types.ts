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
