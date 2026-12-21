import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";

export type SpellingTarget = {
  term_id: string;
  english: string;
  hint: string;
  source_level: string;
  cefr_level: string;
  difficulty_band: string;
};

export type SpellingSourceSet = {
  set_id: string;
  central_letter: string;
  letter_bank: string[];
  targets: SpellingTarget[];
};

export type ResolvedSpellingSet = {
  centerLetter: string;
  letterBank: string[];
  targets: SpellingTarget[];
};

export function spellingBaseLevel(level: ProgressionLevel): "A2" | "B1" | "B2" | undefined;
export function isSpellingTargetAllowed(level: ProgressionLevel, target: SpellingTarget): boolean;
export function resolveSpellingSet(level: ProgressionLevel, set: SpellingSourceSet): ResolvedSpellingSet;
