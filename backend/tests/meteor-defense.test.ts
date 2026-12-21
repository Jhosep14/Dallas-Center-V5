import { test } from "node:test";
import assert from "node:assert/strict";
import {
  demoWords,
  prepareDemo,
} from "../src/models/games/meteor-defense/demo.model";
import a1 from "../src/models/games/shared/content/vocabulary/levels/a1.json";

test("the preview pairs every standalone A1 word with a distinct Spanish prompt", () => {
  assert.deepEqual(
    demoWords.map((w) => w.english),
    a1.entries.map((e) => e.word).filter((w) => !w.includes(" ")),
  );
  assert.equal(
    new Set(demoWords.map((w) => w.spanish.toLowerCase())).size,
    demoWords.length,
  );
  assert.equal(demoWords.find((w) => w.english === "book")?.spanish, "libro");
  assert.equal(demoWords.find((w) => w.english === "tree")?.spanish, "árbol");
});

test("each wave has eight unique targets with unambiguous lock-on", () => {
  const waves = prepareDemo();
  assert.equal(waves.length, 5);
  assert.equal(new Set(waves.flat()).size, 40);
  for (const wave of waves) {
    assert.equal(wave.length, 8);
    assert.equal(new Set(wave.map((w) => w.english[0].toLowerCase())).size, 8);
  }
  assert.ok(waves[0].every((w) => w.english.length <= 4));
  assert.ok(waves[4].every((w) => w.english.length >= 7));
});
