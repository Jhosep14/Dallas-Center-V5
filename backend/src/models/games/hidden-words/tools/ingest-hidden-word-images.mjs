import {
  projectRoot,
  sharedContentRoot,
  frontendPublicRoot,
  gameContentRoot,
} from "../../../../../../tools/content/paths.mjs";

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {DatabaseSync as Database} from "node:sqlite";
import sharp from "sharp";

const levels = [
  "a1",
  "a1-plus",
  "a2",
  "a2-plus",
  "b1",
  "b1-plus",
  "b2",
  "b2-plus",
];
const allowedHosts = new Set(["images.unsplash.com", "images.pexels.com"]);

function fail(message) {
  throw new Error(`Hidden Words ingestion: ${message}`);
}
function normalizeWord(value) {
  return String(value ?? "")
    .toLocaleLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}
function slugify(value) {
  return normalizeWord(value)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
function prettyJson(value) {
  return JSON.stringify(value, null, 2).replace(
    /[\u0080-\uFFFF]/g,
    (character) =>
      `\\u${character.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}

async function reviewDatabasePath() {
 return path.resolve(process.env.HIDDEN_WORD_IMAGE_REVIEW_DB||path.join(projectRoot,'backend/.local/dallas-v5.sqlite'));
}

const databasePath = await reviewDatabasePath();
const database = new Database(databasePath, { readOnly: true });
const rows = database
  .prepare(
    `SELECT word_key, word, status, selected_candidate_json, updated_at
  FROM hidden_word_image_reviews ORDER BY word_key`,
  )
  .all();
database.close();
if (!rows.length) fail(`no local review records found at ${databasePath}`);

const selections = new Map();
for (const row of rows) {
  if (row.status !== "approved")
    fail(
      `${row.word_key} is ${row.status}; approve or discard it before ingestion.`,
    );
  let candidate;
  try {
    candidate = JSON.parse(row.selected_candidate_json ?? "null");
  } catch {
    candidate = null;
  }
  if (!candidate) fail(`${row.word_key} has no approved candidate.`);
  if (candidate.provider !== "unsplash" && candidate.provider !== "pexels")
    fail(`${row.word_key} has unsupported provider ${candidate.provider}.`);
  const imageUrl = new URL(candidate.imageUrl ?? "");
  if (imageUrl.protocol !== "https:" || !allowedHosts.has(imageUrl.hostname))
    fail(`${row.word_key} has an invalid image URL.`);
  if (!candidate.alt || !candidate.creator || !candidate.sourceUrl)
    fail(`${row.word_key} is missing attribution.`);
  selections.set(row.word_key, { ...row, candidate });
}

const downloaded = new Map();
async function localAsset(selection) {
  const replacement = String(selection.word ?? "").trim();
  const filename = `${slugify(replacement || selection.word_key)}.webp`;
  const destination = path.join(
    frontendPublicRoot,
    "assets",
    "hidden-words",
    "modern-photos",
    filename,
  );
  if (!downloaded.has(destination)) {
    const response = await fetch(selection.candidate.imageUrl, {
      cache: "no-store",
    });
    if (!response.ok)
      fail(`${selection.word_key} image download returned ${response.status}.`);
    const buffer = Buffer.from(await response.arrayBuffer());
    await sharp(buffer)
      .resize({ width: 1080, withoutEnlargement: true })
      .webp({ quality: 84 })
      .toFile(destination);
    downloaded.set(destination, true);
  }
  return `/assets/hidden-words/modern-photos/${filename}`;
}

let occurrences = 0;
const appliedKeys = new Set();
const providers = {};
for (const level of levels) {
  const filePath = path.join(
    gameContentRoot("hidden-words"),
    level,
    "hidden-words.json",
  );
  const content = JSON.parse(await fs.readFile(filePath, "utf8"));
  for (const block of content.blocks ?? [])
    for (const set of block.sets ?? [])
      for (const word of set.word_pool ?? []) {
        const selection = selections.get(normalizeWord(word.english));
        if (!selection) continue;
        const candidate = selection.candidate;
        const src = await localAsset(selection);
        const originalWord = word.english;
        if (
          selection.word &&
          selection.word.trim() &&
          normalizeWord(selection.word) !== normalizeWord(originalWord)
        ) {
          word.english = selection.word.trim();
          if (typeof word.image_concept === "string")
            word.image_concept = selection.word.trim();
        }
        word.image = {
          asset_id: `hidden-${candidate.provider}-${candidate.id}`,
          src,
          alt: candidate.alt,
          caption: `Photo by ${candidate.creator} on ${candidate.provider === "unsplash" ? "Unsplash" : "Pexels"}.`,
          creator: candidate.creator,
          creator_url: candidate.creatorUrl,
          provider: candidate.provider,
          license: candidate.license,
          license_url:
            candidate.provider === "unsplash"
              ? "https://unsplash.com/license"
              : "https://www.pexels.com/license/",
          source_url: candidate.sourceUrl,
          provider_asset_id: candidate.id,
        };
        occurrences += 1;
        providers[candidate.provider] =
          (providers[candidate.provider] ?? 0) + 1;
        appliedKeys.add(selection.word_key);
      }
  await fs.writeFile(filePath, `${prettyJson(content)}\n`);
}

if (occurrences === 0) fail("no approved words matched Hidden Words content.");
console.log(
  JSON.stringify({
    words: appliedKeys.size,
    occurrences,
    assets: downloaded.size,
    providers,
  }),
);
