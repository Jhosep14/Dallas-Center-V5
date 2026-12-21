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

const levels = ["a1-plus", "a2", "a2-plus", "b1", "b1-plus", "b2", "b2-plus"];
const allowedHosts = new Set(["images.unsplash.com", "images.pexels.com"]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function reviewDatabasePath() {
 return path.resolve(process.env.BROWSER_IMAGE_REVIEW_DB||path.join(projectRoot,'backend/.local/dallas-v5.sqlite'));
}

const databasePath = await reviewDatabasePath();
const database = new Database(databasePath, { readOnly: true });
const rows = database
  .prepare(
    `SELECT set_id, level, search_query, status, selected_candidate_json, updated_at
  FROM browser_image_reviews ORDER BY level, set_id`,
  )
  .all();
database.close();

assert(
  rows.length === 140,
  `Expected 140 reviewed readings; received ${rows.length}.`,
);
const selections = new Map();
for (const row of rows) {
  assert(
    row.status === "approved",
    `${row.set_id} is ${row.status}, not approved.`,
  );
  const candidate = JSON.parse(row.selected_candidate_json ?? "null");
  assert(candidate, `${row.set_id} has no approved candidate.`);
  assert(
    candidate.provider === "unsplash" || candidate.provider === "pexels",
    `${row.set_id} has an unsupported provider.`,
  );
  const imageUrl = new URL(candidate.imageUrl);
  assert(
    imageUrl.protocol === "https:" && allowedHosts.has(imageUrl.hostname),
    `${row.set_id} has an invalid image URL.`,
  );
  assert(
    candidate.alt && candidate.creator && candidate.sourceUrl,
    `${row.set_id} has incomplete attribution.`,
  );
  selections.set(row.set_id, { ...row, candidate });
}

const manifestSelections = [];
let applied = 0;
for (const level of levels) {
  const filePath = path.join(gameContentRoot("browser"), level, "browser.json");
  const content = JSON.parse(await fs.readFile(filePath, "utf8"));
  for (const block of content.blocks) {
    for (const set of block.sets) {
      if (set.images?.status === "approved_user_photo") {
        applied += 1;
        manifestSelections.push({
          set_id: set.set_id,
          level: content.level,
          search_query: "user-supplied project asset",
          approved_at: set.images.approved_at,
          image: set.images.reading_image,
        });
        continue;
      }
      const review = selections.get(set.set_id);
      assert(review, `No approved image was found for ${set.set_id}.`);
      const candidate = review.candidate;
      const providerName =
        candidate.provider === "unsplash" ? "Unsplash" : "Pexels";
      set.images.reading_image = {
        asset_id: `browser-${candidate.provider}-${candidate.id}`,
        src: candidate.imageUrl,
        alt: candidate.alt,
        caption: `Photo by ${candidate.creator} on ${providerName}.`,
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
      set.images.status = "approved_api_photo";
      set.images.approved_at = review.updated_at;
      applied += 1;
      manifestSelections.push({
        set_id: set.set_id,
        level: review.level,
        search_query: review.search_query,
        approved_at: review.updated_at,
        image: set.images.reading_image,
      });
    }
  }
  await fs.writeFile(filePath, `${JSON.stringify(content, null, 2)}\n`);
}

assert(applied === 140, `Expected to apply 140 images; applied ${applied}.`);
const providerCounts = manifestSelections.reduce((counts, selection) => {
  counts[selection.image.provider] =
    (counts[selection.image.provider] ?? 0) + 1;
  return counts;
}, {});
const manifest = {
  schema_version: "browser-approved-image-selections-v1",
  status: "applied_to_runtime_content",
  applied_at: new Date().toISOString(),
  totals: {
    readings: applied,
    levels: levels.length,
    providers: providerCounts,
  },
  selections: manifestSelections,
};
await fs.writeFile(
  path.join(
    gameContentRoot("browser"),
    "staging",
    "approved-image-selections.json",
  ),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
console.log(JSON.stringify(manifest.totals));
