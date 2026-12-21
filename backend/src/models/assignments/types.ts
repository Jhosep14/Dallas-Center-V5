export const MIN_ASSIGNED_SETS = 1;
export const MAX_ASSIGNED_SETS = 6;

export type LearnerGameAssignment = {
  gameCode: string;
  playableLevel: ProgressionLevel;
  requiredSets: number;
  completedSets: number;
  remainingSets: number;
  lifetimeCompletedSets: number;
};
import type { ProgressionLevel } from "../games/shared/vocabulary.types";
