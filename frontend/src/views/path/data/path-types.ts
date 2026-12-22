import type { ProgressionLevel } from "@/graphql/types";

export type PathActivityState = "done" | "open" | "locked";
export type PathActivityData = {
  id: string;
  kind: "video" | "game";
  topic: "grammar" | "vocabulary" | "review";
  title: string;
  game?:
    | "the-grammar"
    | "deep-vocabulary"
    | "hidden-words"
    | "strands"
    | "word-blast";
  state: PathActivityState;
  lastScore?: { correct: number; total: number } | null;
};
export type PathUnitData = {
  number: number;
  title: string;
  activities: PathActivityData[];
};
export type PathData = {
  level: ProgressionLevel;
  levels: { id: ProgressionLevel; locked: boolean }[];
  units: PathUnitData[];
};

export function activityLabel(
  { kind, topic }: Pick<PathActivityData, "kind" | "topic">,
  es: boolean,
) {
  if (topic === "review") return es ? "Repaso de la unidad" : "Unit review";
  const topics = {
    grammar: es ? "Gramática" : "Grammar",
    vocabulary: es ? "Vocabulario" : "Vocabulary",
  };
  return `${kind === "video" ? "Video" : es ? "Juego" : "Game"} · ${topics[topic]}`;
}
