export type GameCategory =
  | "All"
  | "Word Puzzles"
  | "Spelling & Recall"
  | "Reading"
  | "Vocabulary"
  | "Grammar";

export interface GameItem {
  id: string;
  title: string;
  note: string;
  category: string;
  categoryClass: string;
  images: readonly string[];
  description: string;
  features: readonly string[];
  href: string;
}

export interface CategoryFilterOption {
  id: string;
  label: string;
  count: number;
}
