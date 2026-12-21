import {
  projectRoot,
  sharedContentRoot,
  frontendPublicRoot,
  gameContentRoot,
} from "../../../../../../tools/content/paths.mjs";

import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sourcePath = path.resolve(
  process.env.BROWSER_SOURCE_CATALOG ??
    path.join(
      projectRoot,
      "..",
      "Dallas Center Games",
      "game-documentation",
      "recall-massive-catalog",
      "catalog.json",
    ),
);
const outputDirectory = path.join(gameContentRoot("browser"), "staging");
const levels = ["A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"];
const levelFileNames = {
  "A1+": "a1-plus.json",
  A2: "a2.json",
  "A2+": "a2-plus.json",
  B1: "b1.json",
  "B1+": "b1-plus.json",
  B2: "b2.json",
  "B2+": "b2-plus.json",
};

function wordCount(text) {
  return (text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) ?? []).length;
}

function normalize(text) {
  return text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/[^a-z0-9']+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function browserId(value) {
  return value.replace(/^recall/, "browser");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const sourceBytes = await fs.readFile(sourcePath);
const catalog = JSON.parse(sourceBytes.toString("utf8"));
assert(
  catalog.schema_version === "recall-massive-candidates-v1",
  "Unsupported source schema.",
);
assert(
  catalog.status === "ready for manual approval",
  "The source catalog is not ready for manual approval.",
);
assert(
  catalog.validation?.passed === true,
  "The source catalog reports validation failures.",
);
assert(catalog.sets?.length === 140, "Expected exactly 140 source sets.");

const sourceIds = new Set();
const outputIds = new Set();
const correctedWordCounts = [];
const preparedFiles = [];

for (const level of levels) {
  const sourceSets = catalog.sets.filter((set) => set.game_level === level);
  assert(
    sourceSets.length === 20,
    `${level} must contain exactly 20 readings.`,
  );

  const preparedSets = sourceSets.map((set) => {
    assert(
      !sourceIds.has(set.set_id),
      `Duplicate source set id: ${set.set_id}`,
    );
    sourceIds.add(set.set_id);
    const setId = browserId(set.set_id);
    assert(!outputIds.has(setId), `Duplicate Browser set id: ${setId}`);
    outputIds.add(setId);
    assert(
      Number.isInteger(set.block) && set.block >= 1 && set.block <= 4,
      `${set.set_id} has an invalid block.`,
    );
    assert(
      set.questions?.length === 6,
      `${set.set_id} must contain six questions.`,
    );

    const computedWordCount = wordCount(set.reading);
    if (computedWordCount !== set.reading_word_count) {
      correctedWordCounts.push({
        source_set_id: set.set_id,
        reported: set.reading_word_count,
        computed: computedWordCount,
      });
    }

    const questionOptionCount = ["A1+", "A2", "A2+"].includes(level) ? 3 : 4;
    const questions = set.questions.map((question) => {
      assert(
        question.options?.length === questionOptionCount,
        `${set.set_id}/${question.question_id} has the wrong option count.`,
      );
      assert(
        new Set(question.options.map(normalize)).size ===
          question.options.length,
        `${set.set_id}/${question.question_id} repeats an option.`,
      );
      assert(
        Number.isInteger(question.correct_index) &&
          question.correct_index >= 0 &&
          question.correct_index < question.options.length,
        `${set.set_id}/${question.question_id} has an invalid answer index.`,
      );
      assert(
        normalize(set.reading).includes(normalize(question.evidence_quote)),
        `${set.set_id}/${question.question_id} has no matching evidence.`,
      );
      return {
        question_id: browserId(question.question_id),
        source_question_id: question.question_id,
        operation: question.operation,
        type: question.type,
        question: question.question,
        options: question.options,
        correct_index: question.correct_index,
        evidence_quote: question.evidence_quote,
        evidence_sentence_count: question.evidence_sentence_count,
        level_rationale: question.level_rationale,
        distractor_rationale: question.distractor_rationale,
      };
    });

    const firstProgressionUnit = (set.block - 1) * 3 + 1;
    return {
      set_id: setId,
      source_set_id: set.set_id,
      block: set.block,
      progression_units: [
        firstProgressionUnit,
        firstProgressionUnit + 1,
        firstProgressionUnit + 2,
      ],
      source_unit_ids: [set.source_reference.record_id],
      title: set.title,
      format: set.format,
      target_reading_level: set.target_reading_level,
      reading: set.reading,
      reading_word_count: computedWordCount,
      source_reported_word_count: set.reading_word_count,
      reading_paragraphs: set.reading.split(/\n\n+/),
      questions,
      source_reference: set.source_reference,
      modern_context_source: set.modern_context_source,
      journalism_sources: set.journalism_sources,
      lexical_focus: set.lexical_focus,
      sentence_metrics: set.sentence_metrics,
      language_control: set.language_control,
      quality_audit: set.quality_audit,
      catalog_origin: set.catalog_origin,
      review_status: "pending_user_approval_not_playable",
    };
  });

  const blocks = [1, 2, 3, 4].map((block) => {
    const sets = preparedSets.filter((set) => set.block === block);
    assert(
      sets.length === 5,
      `${level} block ${block} must contain exactly five readings.`,
    );
    return {
      block,
      progression_units: [
        (block - 1) * 3 + 1,
        (block - 1) * 3 + 2,
        (block - 1) * 3 + 3,
      ],
      sets,
    };
  });

  const preparedFile = {
    schema_version: "browser-reading-staging-v1",
    review_status: "pending_user_approval_not_playable",
    manual_approval_required: true,
    game: "Browser",
    game_key: "browser",
    previous_game_name: "Recall",
    level,
    target_reading_level: sourceSets[0].target_reading_level,
    source_book_id: "browser-source-led-reading-catalog",
    source_book_title: "Original source-led Browser reading catalog",
    mapping_status:
      "prepared_from_recall_massive_candidates_not_registered_at_runtime",
    sets_per_block: 5,
    total_sets: 20,
    questions_per_set: 6,
    blocks,
  };
  const fileName = levelFileNames[level];
  await fs.mkdir(outputDirectory, { recursive: true });
  await fs.writeFile(
    path.join(outputDirectory, fileName),
    `${JSON.stringify(preparedFile, null, 2)}\n`,
  );
  preparedFiles.push(fileName);
}

const manifest = {
  schema_version: "browser-ingestion-manifest-v1",
  status: "prepared_not_playable",
  source: path.relative(projectRoot, sourcePath),
  source_schema_version: catalog.schema_version,
  source_sha256: createHash("sha256").update(sourceBytes).digest("hex"),
  game_key: "browser",
  previous_game_key: "recall",
  levels,
  files: preparedFiles,
  totals: {
    levels: levels.length,
    sets: outputIds.size,
    questions: catalog.totals.questions,
  },
  distribution: { sets_per_level: 20, sets_per_block: 5, questions_per_set: 6 },
  corrected_source_word_counts: correctedWordCounts,
  logos: ["/games/browser-lm.webp", "/games/browser-dm.webp"],
  runtime_registration: false,
  blockers: [
    "Manual approval of the candidate readings is still required.",
    "The source catalog has no distinct introduction and reading images for each set.",
    "Five sets per block makes the current 85% progression threshold require five correct completions out of five.",
  ],
};
await fs.writeFile(
  path.join(outputDirectory, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}\n`,
);
console.log(JSON.stringify(manifest, null, 2));
