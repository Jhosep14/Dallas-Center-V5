import level from "../shared/content/vocabulary/levels/a1.json";
import glossary from "../shared/content/vocabulary-catalog.json";

// Pick the furniture from Homes and all of Rooms in a home. Keep demo
// spellings and their review status tied to the original A1 sources.
const rooms = level.entries.filter(
  ({ teaching_topic, word }) =>
    teaching_topic === "Rooms in a home" ||
    (teaching_topic === "Homes" && ["chair", "table"].includes(word)),
);
const extra: Record<string, string> = { chair: "silla", table: "mesa" };

// The numbers are the missing positions, counting from zero including spaces.
const queue: [string, number[]][] = [
  ["chair", [2]],
  ["fridge", [4]],
  ["bedroom", [4]],
  ["sofa", [1]],
  ["toilet", [4]],
  ["bed", [1]],
  ["kitchen", [3]],
  ["table", [0]],
  ["shower", [3]],
  ["TV", [1]],
  ["bathroom", [1, 5]],
  ["living room", [1, 8]],
  ["dining table", [3, 9]],
  ["dining room", [2, 8]],
];

export function wordBlastDeck() {
  return queue.map(([name, gaps]) => {
    const source = rooms.find((entry) => entry.word === name);
    const spanish =
      extra[name] ??
      glossary.terms.find(
        (term) => term.level === "A1" && term.english === name,
      )?.spanish;
    if (
      !source ||
      !spanish ||
      gaps.some((i) => !/[a-z]/i.test(source.word.charAt(i)))
    )
      throw new Error(`Invalid A1 Word Blast prompt: ${name}`);
    return { english: source.word, spanish, gaps };
  });
}
