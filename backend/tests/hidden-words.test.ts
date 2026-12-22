import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { PROJECT_ROOT } from "../src/config/environment";
import { hiddenWordsRounds } from "../src/models/games/hidden-words/demo.model";
import type { HiddenVocabularyContent } from "../src/models/games/hidden-words/content.types";
import {
  getBlockSets,
  getGameContentLevels,
} from "../src/models/games/shared/content-registry";

test("every catalog set has four playable stages with unambiguous photo choices", () => {
  for (const level of getGameContentLevels("hidden-words")) {
    for (let block = 1; block <= 4; block++) {
      const group = getBlockSets("hidden-words", level, block);
      assert.ok(group?.sets.length);
      for (const { raw, content } of group.sets) {
        const { stages } = content as HiddenVocabularyContent;
        assert.ok(Array.isArray(stages), raw.set_id);
        assert.deepEqual(
          stages.map((s) => s.pictures.length),
          [3, 4, 5, 6],
          raw.set_id,
        );
        for (const { pictures } of stages) {
          const prompts = new Set<string>();
          const images = new Set<string>();
          for (const { word, imageSrc } of pictures) {
            assert.ok(word.trim() && imageSrc, raw.set_id);
            assert.ok(
              existsSync(join(PROJECT_ROOT, "frontend/public", imageSrc)),
              imageSrc,
            );
            prompts.add(word.trim().toLowerCase());
            images.add(imageSrc);
          }
          assert.equal(prompts.size, pictures.length, raw.set_id);
          assert.equal(images.size, pictures.length, raw.set_id);
        }
      }
    }
  }
});

test("the A1 demo revisits each of nine distinct pictures in a later doll", () => {
  const rounds = hiddenWordsRounds();
  assert.deepEqual(
    rounds.map((round) => round.length),
    [3, 4, 5, 6],
  );
  const pictures = new Map<string, string>();
  for (const round of rounds) {
    assert.equal(new Set(round.map((p) => p.id)).size, round.length);
    for (const { id, english, src, alt } of round) {
      assert.ok(english && alt);
      assert.match(src, /^\/assets\/hidden-words\/.+\.webp$/);
      if (pictures.has(id)) assert.equal(pictures.get(id), src);
      pictures.set(id, src);
    }
  }
  assert.equal(new Set(pictures.values()).size, 9);
  for (const id of pictures.keys())
    assert.equal(rounds.flat().filter((p) => p.id === id).length, 2);
});
