import {
  projectRoot,
  sharedContentRoot,
  frontendPublicRoot,
  gameContentRoot,
} from "../../../../../../tools/content/paths.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const inputRoot = path.resolve(
  process.argv[2] ?? path.join(os.homedir(), "Downloads"),
);
const outputRoot = gameContentRoot("processing-information");

const LEVEL_IMPORTS = [
  {
    sourceFile: "a1_20_readings_diverse.json",
    sourceLevel: "A1",
    playableLevel: "A1+",
    directory: "a1-plus",
  },
  {
    sourceFile: "a1_plus_20_readings_diverse.json",
    sourceLevel: "A1+",
    playableLevel: "A2",
    directory: "a2",
  },
  {
    sourceFile: "a2_20_readings_diverse.json",
    sourceLevel: "A2",
    playableLevel: "A2+",
    directory: "a2-plus",
  },
  {
    sourceFile: "a2_plus_20_readings_diverse.json",
    sourceLevel: "A2+",
    playableLevel: "B1",
    directory: "b1",
  },
  {
    sourceFile: "b1_20_readings_diverse.json",
    sourceLevel: "B1",
    playableLevel: "B1+",
    directory: "b1-plus",
  },
  {
    sourceFile: "b1_plus_20_readings_diverse.json",
    sourceLevel: "B1+",
    playableLevel: "B2",
    directory: "b2",
  },
  {
    sourceFile: "b2_20_readings_diverse.json",
    sourceLevel: "B2",
    playableLevel: "B2+",
    directory: "b2-plus",
  },
];

const STARTING_WPM = {
  "A1+": 120,
  A2: 150,
  "A2+": 150,
  B1: 180,
  "B1+": 180,
  B2: 180,
  "B2+": 180,
};

function fail(message) {
  throw new Error(`WPM ingestion: ${message}`);
}

function slugLevel(level) {
  return level.toLowerCase().replace("+", "plus");
}

function loadSource(mapping) {
  const inputPath = path.join(inputRoot, mapping.sourceFile);
  if (!fs.existsSync(inputPath)) fail(`missing ${inputPath}`);
  const payload = JSON.parse(fs.readFileSync(inputPath, "utf8"));
  if (payload?.metadata?.level !== mapping.sourceLevel) {
    fail(
      `${mapping.sourceFile} declares ${payload?.metadata?.level ?? "no level"}; expected ${mapping.sourceLevel}`,
    );
  }
  if (!Array.isArray(payload.readings) || payload.readings.length !== 20) {
    fail(`${mapping.sourceFile} must contain exactly 20 readings`);
  }
  return payload;
}

function normalizeSection(section, readingId, sectionIndex) {
  const optionsRecord = section?.question?.options;
  const options = [optionsRecord?.A, optionsRecord?.B, optionsRecord?.C];
  if (options.some((option) => typeof option !== "string" || !option.trim())) {
    fail(
      `reading ${readingId}, section ${sectionIndex + 1} needs options A, B, and C`,
    );
  }
  const answer = String(section?.question?.answer ?? "").toUpperCase();
  const correctIndex = ["A", "B", "C"].indexOf(answer);
  if (correctIndex < 0)
    fail(
      `reading ${readingId}, section ${sectionIndex + 1} has invalid answer ${answer}`,
    );
  const passage = String(section?.text ?? "").trim();
  const calculatedWordCount = passage.split(/\s+/).filter(Boolean).length;
  if (!passage)
    fail(
      `reading ${readingId}, section ${sectionIndex + 1} needs passage text`,
    );
  const question = String(section?.question?.prompt ?? "").trim();
  if (!question)
    fail(`reading ${readingId}, section ${sectionIndex + 1} needs a question`);
  return {
    section_id: `s${String(sectionIndex + 1).padStart(2, "0")}`,
    passage,
    word_count: calculatedWordCount,
    reported_word_count: Number(section.word_count),
    question,
    options,
    correct_index: correctIndex,
  };
}

function buildRuntimeFile(mapping, payload) {
  const sets = payload.readings.map((reading, readingIndex) => {
    const readingNumber = readingIndex + 1;
    if (!Array.isArray(reading.sections) || reading.sections.length !== 5) {
      fail(
        `${mapping.sourceFile} reading ${reading.id ?? readingNumber} must contain five sections`,
      );
    }
    const block = Math.floor(readingIndex / 5) + 1;
    const progressionUnits = [block * 3 - 2, block * 3 - 1, block * 3];
    const levelSlug = slugLevel(mapping.playableLevel);
    return {
      set_id: `processing-information-${levelSlug}-r${String(readingNumber).padStart(2, "0")}`,
      block,
      progression_units: progressionUnits,
      source_unit_ids: [
        `uploaded-wpm-${slugLevel(mapping.sourceLevel)}-reading-${String(readingNumber).padStart(2, "0")}`,
      ],
      source_reading_id: reading.id,
      source_level: mapping.sourceLevel,
      title: String(reading.title ?? `Reading ${readingNumber}`),
      domain: String(reading.domain ?? "General reading"),
      text_type: String(reading.text_type ?? "reading"),
      communicative_function: String(
        reading.communicative_function ?? "read for understanding",
      ),
      starting_wpm: STARTING_WPM[mapping.playableLevel],
      sections: reading.sections.map((section, sectionIndex) =>
        normalizeSection(section, reading.id ?? readingNumber, sectionIndex),
      ),
    };
  });

  return {
    schema_version: "3.0",
    game: "Words Per Minute",
    game_key: "processing-information",
    level: mapping.playableLevel,
    source_level: mapping.sourceLevel,
    source_book_id: `uploaded-wpm-${slugLevel(mapping.sourceLevel)}`,
    source_book_title: `User-provided ${mapping.sourceLevel} WPM reading database`,
    source_file: mapping.sourceFile,
    mapping_status: `${mapping.sourceLevel} source language mapped to ${mapping.playableLevel} playable level`,
    review_status: "approved_for_runtime",
    sets_per_block: 5,
    total_sets: sets.length,
    sections_per_set: 5,
    pace_policy: {
      starting_wpm: STARTING_WPM[mapping.playableLevel],
      correct_answer_increase_wpm: 30,
      incorrect_answer_increase_wpm: 0,
    },
    source_dataset: {
      reading_count: payload.metadata.reading_count,
      sections_per_reading: payload.metadata.sections_per_reading,
      words_per_section: payload.metadata.words_per_section,
      question_type: payload.metadata.question_type,
      validation: payload.metadata.validation,
    },
    blocks: Array.from({ length: 4 }, (_, index) => {
      const block = index + 1;
      return {
        block,
        progression_units: [block * 3 - 2, block * 3 - 1, block * 3],
        sets: sets.filter((set) => set.block === block),
      };
    }),
  };
}

for (const mapping of LEVEL_IMPORTS) {
  const payload = loadSource(mapping);
  const runtime = buildRuntimeFile(mapping, payload);
  const destination = path.join(
    outputRoot,
    mapping.directory,
    "processing-information.json",
  );
  fs.writeFileSync(destination, `${JSON.stringify(runtime, null, 2)}\n`);
  process.stdout.write(
    `${mapping.sourceLevel} -> ${mapping.playableLevel}: ${runtime.total_sets} readings written to ${path.relative(projectRoot, destination)}\n`,
  );
}
