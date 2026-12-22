import a1 from "./content/a1/hidden-words.json";

// Concrete, visually distinct objects from the first A1 block. Use the same
// nine-word recall pattern as the reviewed sets: each word appears twice.
const rounds = [
  ["camera", "book", "toothbrush"],
  ["keys", "bag", "phone", "passport"],
  ["bed", "fridge", "book", "toothbrush", "camera"],
  ["bag", "fridge", "passport", "phone", "bed", "keys"],
];

export function hiddenWordsRounds() {
  const pool = a1.blocks[0].sets.flatMap((set) => set.word_pool);
  return rounds.map((words) =>
    words.map((word) => {
      const entry = pool.find((item) => item.english === word);
      if (!entry?.image?.src) throw new Error(`Missing A1 picture for ${word}`);
      return {
        id: entry.term_id,
        english: entry.english,
        src: entry.image.src,
        alt: entry.image.alt,
      };
    }),
  );
}
