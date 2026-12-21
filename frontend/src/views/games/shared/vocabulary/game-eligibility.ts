import type { ProgressionLevel, VocabularyGameCode } from "./vocabulary.types";

export const PLAYABLE_LEVELS = [
  "A1",
  "A1+",
  "A2",
  "A2+",
  "B1",
  "B1+",
  "B2",
  "B2+",
] as const satisfies readonly ProgressionLevel[];

/** The single curriculum level available without an account. */
export const GUEST_GAME_LEVEL = "A2+" as const satisfies ProgressionLevel;

export const GAME_MINIMUM_LEVEL = {
  "party-pop": "B1",
  connections: "A1",
  "spelling-bee": "A2",
  wordle: "A2",
  strands: "A1",
  "deep-vocabulary": "A1",
  "hidden-words": "A1",
  "the-grammar": "A1",
  browser: "A1+",
  "processing-information": "A1+",
  "word-association": "B1",
} as const satisfies Record<VocabularyGameCode, ProgressionLevel>;

export const GAME_ELIGIBILITY = Object.fromEntries(
  Object.entries(GAME_MINIMUM_LEVEL).map(([gameCode, minimumLevel]) => {
    const minimumIndex = PLAYABLE_LEVELS.indexOf(minimumLevel);
    return [gameCode, PLAYABLE_LEVELS.slice(minimumIndex)];
  }),
) as unknown as Record<VocabularyGameCode, readonly ProgressionLevel[]>;

/** Levels currently backed by the reviewed exercise corpus. */
export const GAME_CONTENT_LEVELS: Record<
  VocabularyGameCode,
  readonly ProgressionLevel[]
> = {
  "party-pop": ["B1", "B1+", "B2", "B2+"],
  connections: ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"],
  "spelling-bee": ["A2", "A2+", "B1", "B1+", "B2", "B2+"],
  wordle: ["A2", "A2+", "B1", "B1+", "B2", "B2+"],
  strands: ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"],
  "deep-vocabulary": ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"],
  "hidden-words": ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"],
  "the-grammar": ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"],
  browser: ["A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"],
  "processing-information": ["A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"],
  "word-association": ["B1", "B1+", "B2", "B2+"],
};

/**
 * Levels that the runtime can actually serve from the reviewed corpus.
 * Games without a registered corpus keep their minimum-level demo gate.
 */
export function getGameContentLevels(
  gameCode: VocabularyGameCode,
): readonly ProgressionLevel[] {
  return GAME_CONTENT_LEVELS[gameCode].length
    ? GAME_CONTENT_LEVELS[gameCode]
    : GAME_ELIGIBILITY[gameCode];
}

export function isGameCode(value: string): value is VocabularyGameCode {
  return Object.hasOwn(GAME_MINIMUM_LEVEL, value);
}

export function isGameAvailableAtLevel(
  gameCode: VocabularyGameCode,
  learnerLevel: ProgressionLevel,
): boolean {
  return getGameContentLevels(gameCode).includes(learnerLevel);
}

/** Display-only ordering; access is enforced again by the backend. */
export function levelRank(level: string) {
  return (PLAYABLE_LEVELS as readonly string[]).indexOf(level);
}
