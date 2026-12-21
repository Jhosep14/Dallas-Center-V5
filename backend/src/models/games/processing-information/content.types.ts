import type { ProgressionLevel } from "../shared/vocabulary.types";

export type ReadingCheckpoint = {
  id: string;
  passage: string;
  wordCount: number;
  question: string;
  options: string[];
  correctIndex: number;
};

export type WpmPlayable = {
  title: string;
  domain: string;
  textType: string;
  communicativeFunction: string;
  sourceLevel: string;
  playableLevel: ProgressionLevel;
  startingWpm: number;
  checkpoints: ReadingCheckpoint[];
  progressionUnit: number;
  blockId: number;
  sourceUnitId?: string;
};
