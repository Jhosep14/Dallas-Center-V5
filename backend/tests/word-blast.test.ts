import { test } from "node:test";
import assert from "node:assert/strict";
import { wordBlastDeck } from "../src/models/games/word-blast/demo.model";
import a1 from "../src/models/games/shared/content/vocabulary/levels/a1.json";

test("Word Blast includes the A1 Rooms in a home set plus chair and table", () => {
  const deck = wordBlastDeck();
  const expected = a1.entries
    .filter((entry) => entry.teaching_topic === "Rooms in a home")
    .map((entry) => entry.word);
  assert.deepEqual(
    deck.map((p) => p.english).sort(),
    [...expected, "chair", "table"].sort(),
  );
  assert.equal(deck.length, 14);
  assert.equal(deck.flatMap((p) => p.gaps).length, 18);
  for (const { english, spanish, gaps } of deck) {
    assert(spanish.trim());
    assert.ok(gaps.length === 1 || gaps.length === 2);
    assert.equal(new Set(gaps).size, gaps.length);
    for (const gap of gaps) assert.match(english.charAt(gap), /^[A-Z]$/i);
  }
});

test("the three opening words and first arrival support the starting letters", () => {
  const first = wordBlastDeck().slice(0, 4);
  assert.deepEqual(
    first.map(({ english, gaps }) => [english, english[gaps[0]]]),
    [
      ["chair", "a"],
      ["fridge", "g"],
      ["bedroom", "o"],
      ["sofa", "o"],
    ],
  );
});
