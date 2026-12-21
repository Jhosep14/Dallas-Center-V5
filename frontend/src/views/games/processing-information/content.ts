import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";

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

export const EMPTY_WPM_READING: WpmPlayable = {
  title: "Loading your reading…",
  domain: "Reading comprehension",
  textType: "reading",
  communicativeFunction: "read for understanding",
  sourceLevel: "",
  playableLevel: "A1+",
  startingWpm: 120,
  checkpoints: [],
  progressionUnit: 1,
  blockId: 1,
};
