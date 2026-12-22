import type { LearningLevel } from "../users.types";

export type PathTopic = "grammar" | "vocabulary" | "review";
export type PathGame =
  "the-grammar" | "deep-vocabulary" | "hidden-words" | "strands" | "word-blast";
export type PathActivity = {
  id: string;
  kind: "video" | "game";
  topic: PathTopic;
  title: string;
  game?: PathGame;
};
export type PathUnit = {
  number: number;
  title: string;
  activities: PathActivity[];
};

const video = (id: string, topic: PathTopic, title: string): PathActivity => ({
  id,
  kind: "video",
  topic,
  title,
});
const game = (
  id: string,
  topic: PathTopic,
  title: string,
  code: PathGame,
): PathActivity => ({ id, kind: "game", topic, title, game: code });

// A1
const a1: PathUnit[] = [
  {
    number: 1,
    title: "Hello",
    activities: [
      video("a1-u1-be-singular", "grammar", "Present simple be: singular"),
      video("a1-u1-be-questions", "grammar", "Yes/no questions with be"),
      game("a1-u1-grammar", "grammar", "Precision Grammar", "the-grammar"),
      video("a1-u1-countries", "vocabulary", "Countries and nationalities"),
      video("a1-u1-numbers", "vocabulary", "Numbers 0-10"),
      game("a1-u1-strands", "vocabulary", "Strands", "strands"),
      game("a1-u1-review", "review", "Deep Vocabulary", "deep-vocabulary"),
    ],
  },
  {
    number: 2,
    title: "My home",
    activities: [
      video("a1-u2-be-plural", "grammar", "Present simple be: plural"),
      video("a1-u2-question-words", "grammar", "Question words with be"),
      video("a1-u2-be-questions", "grammar", "Questions with be: plural"),
      game("a1-u2-grammar", "grammar", "Precision Grammar", "the-grammar"),
      video("a1-u2-places", "vocabulary", "Places in town"),
      video("a1-u2-rooms", "vocabulary", "Rooms in a house"),
      game("a1-u2-marbles", "vocabulary", "Marble Adventures", "word-blast"),
      game("a1-u2-hidden", "vocabulary", "Hidden Words", "hidden-words"),
      game("a1-u2-review", "review", "Deep Vocabulary", "deep-vocabulary"),
    ],
  },
  {
    number: 3,
    title: "My stuff",
    activities: [
      video("a1-u3-possessive-s", "grammar", "Possessive 's"),
      video("a1-u3-possessives", "grammar", "Possessive adjectives"),
      video("a1-u3-this-that", "grammar", "This, that, these and those"),
      game("a1-u3-grammar", "grammar", "Precision Grammar", "the-grammar"),
      video("a1-u3-colours", "vocabulary", "Colours"),
      video("a1-u3-travel", "vocabulary", "Travel items"),
      game("a1-u3-strands", "vocabulary", "Strands", "strands"),
      game("a1-u3-review", "review", "Deep Vocabulary", "deep-vocabulary"),
    ],
  },
  {
    number: 4,
    title: "Habits",
    activities: [
      video("a1-u4-frequency", "grammar", "Adverbs of frequency"),
      video("a1-u4-present", "grammar", "Present simple"),
      video("a1-u4-questions", "grammar", "Present simple questions"),
      game("a1-u4-grammar", "grammar", "Precision Grammar", "the-grammar"),
      video("a1-u4-days", "vocabulary", "Days of the week"),
      video("a1-u4-numbers", "vocabulary", "Numbers 11-100"),
      game("a1-u4-strands", "vocabulary", "Strands", "strands"),
      game("a1-u4-review", "review", "Deep Vocabulary", "deep-vocabulary"),
    ],
  },
];

export const PATH_UNITS: Partial<Record<LearningLevel, PathUnit[]>> = {
  A1: a1,
};
