import type { ConnectionsGroup } from "./connections/content";
import type { DeepQuestion } from "./deep-vocabulary/content";
import type { DollStageData, HiddenTopicPool } from "./hidden-words/content";
import type { SpellingBeePuzzle } from "./spelling-bee/content";
import type { StrandsPuzzle } from "./strands/content";
import type { SyntaxSentence } from "./the-grammar/content";
import type { WordlePuzzle } from "./wordle/content";

export const GAME_CONTENT_READY = true;

export type ContentSourceRef = {
  book_id: string;
  unit_id: string;
  source_unit_id?: string;
  progression_unit?: number;
  page_number: number;
  source_fragment_id: string;
  source_level?: string;
};

const sourceRefs: ContentSourceRef[] = [];

const emptySpellingPuzzle: SpellingBeePuzzle = {
  centerLetter: "",
  outerLetters: [],
  validWords: [],
  pangram: "",
};

const emptyWordlePuzzle: WordlePuzzle = {
  targetWord: "",
  wordLength: 0,
  maxGuesses: 0,
  hints: ["", "", ""],
};

const emptyStrandsPuzzle: StrandsPuzzle = {
  theme: "",
  spangram: "",
  grid: [],
  themeWords: [],
};

export const emptyConnections = {
  content: { groups: [] as ConnectionsGroup[], sourceRefs },
};

export const emptySpellingBee = {
  content: { puzzle: emptySpellingPuzzle, sourceRefs },
};

export const emptyWordle = {
  content: {
    puzzle: emptyWordlePuzzle,
    puzzles: [] as WordlePuzzle[],
    sourceRefs,
  },
};

export const emptyStrands = {
  content: { puzzle: emptyStrandsPuzzle, sourceRefs },
};

export const emptyDeep = {
  content: {
    questionsByLevel: {
      A1: [],
      "A1+": [],
      A2: [],
      "A2+": [],
      B1: [],
      "B1+": [],
      B2: [],
      "B2+": [],
    } as Record<string, DeepQuestion[]>,
    sourceRefs,
  },
};

export const emptyHidden = {
  content: {
    stages: [] as DollStageData[],
    topicPools: [] as HiddenTopicPool[],
    sourceRefs,
  },
};

export const emptySyntax = {
  content: { sentences: [] as SyntaxSentence[], sourceRefs },
};
