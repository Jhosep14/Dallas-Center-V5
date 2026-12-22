import { randomInt, randomUUID } from "node:crypto";
import {
  getReviewFile,
  normalizeContent,
} from "../games/shared/content-registry";
import { wordBlastDeck } from "../games/word-blast/demo.model";
import type { LearningLevel } from "../users.types";
import type { PathGame, PathUnit } from "./units";

const ROUND_SIZE = 10;

function shuffle<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// One item per topic in turn
function balanced<T>(items: T[], topicOf: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of shuffle(items)) {
    const topic = topicOf(item);
    groups.set(topic, [...(groups.get(topic) ?? []), item]);
  }
  const result: T[] = [];
  while (result.length < ROUND_SIZE && groups.size)
    for (const [topic, group] of groups) {
      const item = group.pop();
      if (!item) groups.delete(topic);
      else if (result.length < ROUND_SIZE) result.push(item);
    }
  return result;
}

function uniqueBy<T>(items: T[], keyOf: (item: T) => string) {
  return [...new Map(items.map((item) => [keyOf(item), item])).values()];
}

function levelSets(
  game: Exclude<PathGame, "word-blast">,
  level: LearningLevel,
) {
  return (getReviewFile(game, level)?.blocks ?? []).flatMap(({ sets }) => sets);
}

function grammarRound(level: LearningLevel, unit: PathUnit) {
  const sets = levelSets("the-grammar", level)
    .filter((set) => set.progression_units.includes(unit.number))
    .map((set) => normalizeContent("the-grammar", level, set) as any);
  const sentences = uniqueBy(
    sets.flatMap((set) => set.sentences),
    (sentence) => sentence.sentence,
  );
  return {
    sentences: balanced(sentences, (sentence) => sentence.grammarTopic),
    timerSeconds: sets[0]?.timerSeconds,
    grammarTopic: unit.title,
    unitTopic: [...new Set(sets.map((set) => set.grammarTopic))].join(" · "),
  };
}

function vocabularyRound(level: LearningLevel, unit: PathUnit) {
  const term = `-u${String(unit.number).padStart(2, "0")}-`;
  const questions = levelSets("deep-vocabulary", level).flatMap((set) => {
    const { questions } = normalizeContent(
      "deep-vocabulary",
      level,
      set,
    ) as any;
    return (set.questions as any[]).flatMap((raw, index) =>
      raw.term_id.includes(term)
        ? [
            {
              ...questions[index],
              progressionUnit: unit.number,
              termId: raw.term_id,
              category: raw.semantic_category,
            },
          ]
        : [],
    );
  });
  return {
    questions: balanced(
      uniqueBy(shuffle(questions), (question) => question.termId),
      (question) => question.category,
    ),
  };
}

function unitSet(
  game: "hidden-words" | "strands",
  level: LearningLevel,
  unit: PathUnit,
) {
  const sets = levelSets(game, level).filter(
    ({ progression_units: units }) =>
      units.length === 1 && units[0] === unit.number,
  );
  const block = Math.ceil(unit.number / 3);
  return sets.length
    ? normalizeContent(game, level, { ...sets[randomInt(sets.length)], block })
    : null;
}

export function pathRound(
  game: PathGame,
  level: LearningLevel,
  unit: PathUnit,
) {
  const content =
    game === "the-grammar"
      ? grammarRound(level, unit)
      : game === "deep-vocabulary"
        ? vocabularyRound(level, unit)
        : game === "word-blast"
          ? { deck: wordBlastDeck() }
          : unitSet(game, level, unit);
  if (!content)
    throw Object.assign(new Error("This activity has no exercises yet."), {
      status: 404,
    });
  return { id: randomUUID(), block: Math.ceil(unit.number / 3), content };
}
