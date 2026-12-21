export type VocabularyDifficulty = "Starter" | "Growing" | "Stretch";
export type ProgressionLevel =
  "A1" | "A1+" | "A2" | "A2+" | "B1" | "B1+" | "B2" | "B2+";
export type VocabularyGameCode =
  | "connections"
  | "spelling-bee"
  | "wordle"
  | "strands"
  | "deep-vocabulary"
  | "hidden-words"
  | "the-grammar"
  | "browser"
  | "processing-information"
  | "word-association"
  | "party-pop";

export type VocabularyGame = {
  id: VocabularyGameCode;
  name: string;
  category: string;
  description: string;
  duration: string;
  difficulty: VocabularyDifficulty;
  icon: string;
  palette: "lilac" | "honey" | "rose" | "sky" | "mint" | "orange";
  mode:
    | "connections"
    | "spellingBee"
    | "wordle"
    | "strands"
    | "submarine"
    | "matryoshka"
    | "validError"
    | "reading"
    | "speedReading"
    | "wordAssociation";
  minimumLevel: ProgressionLevel;
};

export type SourceReference = {
  book_id: string;
  source_unit_id: string;
  unit_id?: string;
  progression_unit: number;
  page_number?: number;
  source_fragment_id?: string;
  source_level?: string;
};
