import {
  projectRoot,
  sharedContentRoot,
  frontendPublicRoot,
  gameContentRoot,
} from "../../../../../../tools/content/paths.mjs";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SOURCE_URL =
  "https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000";
const LEVEL_ORDER = new Map([
  ["A1", 0],
  ["A2", 1],
  ["B1", 2],
  ["B2", 3],
  ["C1", 4],
]);
const DISPLAY_LEVELS = new Map([
  ["a2", "A2"],
  ["a2-plus", "A2"],
  ["b1", "B1"],
  ["b1-plus", "B1"],
  ["b2", "B2"],
  ["b2-plus", "B2"],
]);

const response = await fetch(SOURCE_URL, {
  headers: { "user-agent": "Dallas Center CEFR vocabulary audit" },
});
if (!response.ok)
  throw new Error(`Oxford vocabulary source returned ${response.status}.`);
const source = await response.text();
const officialLevels = new Map();

for (const match of source.matchAll(
  /<li\s+([^>]*data-hw="[^"]+"[^>]*)>.*?<\/li>/gs,
)) {
  const attributes = Object.fromEntries(
    [...match[1].matchAll(/data-([a-z0-9]+)="([^"]*)"/g)].map((item) => [
      item[1],
      item[2],
    ]),
  );
  const word = attributes.hw?.toLowerCase();
  const level = attributes.ox5000?.toUpperCase();
  if (!word || !LEVEL_ORDER.has(level)) continue;
  const existing = officialLevels.get(word);
  if (!existing || LEVEL_ORDER.get(level) < LEVEL_ORDER.get(existing))
    officialLevels.set(word, level);
}

const errors = [];
let setCount = 0;
let targetCount = 0;
for (const [slug, expectedLevel] of DISPLAY_LEVELS) {
  const filename = path.join(
    gameContentRoot("spelling-bee"),
    slug,
    "spelling-bee.json",
  );
  const document = JSON.parse(fs.readFileSync(filename, "utf8"));
  for (const set of document.blocks.flatMap((block) => block.sets)) {
    setCount += 1;
    for (const target of set.targets) {
      targetCount += 1;
      const officialLevel = officialLevels.get(target.english.toLowerCase());
      if (officialLevel !== expectedLevel) {
        errors.push(
          `${document.level}/${set.set_id}: ${target.english} is ${officialLevel ?? "absent"}, expected ${expectedLevel}`,
        );
      }
    }
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(
    `Verified ${targetCount} answers in ${setCount} sets against the Oxford 3000 and 5000 CEFR classifications.`,
  );
}
