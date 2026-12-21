import {
  projectRoot,
  sharedContentRoot,
  frontendPublicRoot,
  gameContentRoot,
} from "../../../../../../tools/content/paths.mjs";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  auditStrandsSet,
  generateStrandsSet,
  normalizeLetters,
  STRANDS_GENERATOR_VERSION,
} from "../strands-core.mjs";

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
const catalog = JSON.parse(
  fs.readFileSync(
    path.join(sharedContentRoot, "vocabulary-catalog.json"),
    "utf8",
  ),
);
const sourceTerms = new Map();
const catalogTermsById = new Map(
  catalog.terms.map((term) => [term.term_id, term]),
);

for (const term of catalog.terms) {
  if (normalizeLetters(term.english).length < 3) continue;
  const terms = sourceTerms.get(term.source_unit_id) ?? [];
  terms.push(term);
  sourceTerms.set(term.source_unit_id, terms);
}

let generated = 0;
let retained = 0;
const output = [];
for (const level of levels) {
  const filename = path.join(gameContentRoot("strands"), level, "strands.json");
  const document = JSON.parse(fs.readFileSync(filename, "utf8"));
  const documentSets = document.blocks.flatMap((block) => block.sets);
  const documentTerms = documentSets.flatMap((set) =>
    set.paths
      .filter((path) => path.kind === "theme" && path.term_id)
      .flatMap((path) =>
        set.source_unit_ids.map((sourceUnitId) => ({
          term_id: path.term_id,
          source_unit_id: sourceUnitId,
          section: set.theme,
          english: path.answer,
        })),
      ),
  );
  const documentTermsById = new Map(
    documentTerms.map((term) => [term.term_id, term]),
  );
  for (const block of document.blocks) {
    block.sets = block.sets.map((set) => {
      const sections = new Set(
        set.paths
          .filter((path) => path.kind === "theme")
          .map(
            (path) =>
              catalogTermsById.get(path.term_id)?.section ??
              documentTermsById.get(path.term_id)?.section,
          )
          .filter(Boolean),
      );
      const catalogVocabulary = set.source_unit_ids
        .flatMap((unitId) => sourceTerms.get(unitId) ?? [])
        .filter((term) => !sections.size || sections.has(term.section));
      const generatedVocabulary = documentTerms.filter(
        (term) =>
          set.source_unit_ids.includes(term.source_unit_id) &&
          (!sections.size || sections.has(term.section)),
      );
      const vocabulary = [
        ...new Map(
          [...catalogVocabulary, ...generatedVocabulary].map((term) => [
            term.term_id,
            term,
          ]),
        ).values(),
      ];
      if (auditStrandsSet(set, vocabulary).passed) {
        retained += 1;
        return { ...set, generator_version: STRANDS_GENERATOR_VERSION };
      }
      const next = generateStrandsSet(set, vocabulary);
      const audit = auditStrandsSet(next, vocabulary);
      if (!audit.passed)
        throw new Error(
          `${set.set_id}: ${audit.issues.map((issue) => issue.message).join(" ")}`,
        );
      generated += 1;
      return next;
    });
  }
  output.push({ filename, document });
  process.stdout.write(`${level}: ${documentSets.length} boards checked\n`);
}

for (const { filename, document } of output)
  fs.writeFileSync(filename, `${JSON.stringify(document, null, 2)}\n`);

process.stdout.write(
  `Strands regeneration complete: ${generated + retained} boards passed (${generated} regenerated, ${retained} retained).\n`,
);
