import a1 from "../shared/content/vocabulary/levels/a1.json";
import glossary from "../shared/content/vocabulary-catalog.json";
import supplements from "./demo-spanish.json";

// A1 practice and design preview only. Neither source nor the extra glosses
// are approved course material. Leave their review status untouched.
const spanish = new Map(
  glossary.terms
    .filter((term) => term.level === "A1" && term.spanish)
    .map((term) => [term.english.toLowerCase(), term.spanish!]),
);
for (const [english, translation] of Object.entries(supplements))
  spanish.set(english.toLowerCase(), translation);

export const demoWords = a1.entries
  .filter(({ word }) => /^[a-z]+(?:-[a-z]+)?$/i.test(word))
  .map(({ word }) => {
    const translation = spanish.get(word.toLowerCase());
    if (!translation)
      throw new Error(`Missing A1 preview translation for ${word}`);
    return { english: word, spanish: translation.replace(/\/a$/, "") };
  });

export function prepareDemo() {
  const remaining = new Set(demoWords);
  return [
    [2, 4],
    [4, 5],
    [5, 6],
    [6, 8],
    [7, 11],
  ].map(([min, max]) => {
    const initials = new Set<string>();
    return Array.from({ length: 8 }, () => {
      // Unique initials make the first keystroke unambiguous in both modes.
      const candidates = [...remaining].filter(
        ({ english }) =>
          english.length >= min &&
          english.length <= max &&
          !initials.has(english[0].toLowerCase()),
      );
      const word = candidates[Math.floor(Math.random() * candidates.length)];
      initials.add(word.english[0].toLowerCase());
      remaining.delete(word);
      return word;
    });
  });
}
