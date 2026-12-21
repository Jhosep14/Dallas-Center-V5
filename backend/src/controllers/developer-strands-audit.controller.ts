import {
  auditStrandsSet,
  STRANDS_GENERATOR_VERSION,
} from "../models/games/strands/strands-core.mjs";
import { requireDeveloper } from "../models/auth/session";
import vocabularyCatalog from "../models/games/shared/content/vocabulary-catalog.json";
import a1Plus from "../models/games/strands/content/a1-plus/strands.json";
import a1 from "../models/games/strands/content/a1/strands.json";
import a2Plus from "../models/games/strands/content/a2-plus/strands.json";
import a2 from "../models/games/strands/content/a2/strands.json";
import b1Plus from "../models/games/strands/content/b1-plus/strands.json";
import b1 from "../models/games/strands/content/b1/strands.json";
import b2Plus from "../models/games/strands/content/b2-plus/strands.json";
import b2 from "../models/games/strands/content/b2/strands.json";

const documents = [a1, a1Plus, a2, a2Plus, b1, b1Plus, b2, b2Plus] as const;
const playableLevels = new Set(documents.map((document) => document.level));
const catalogTerms = vocabularyCatalog.terms;
const catalogTermsById = new Map(
  catalogTerms.map((term) => [term.term_id, term]),
);

function setsFor(document: (typeof documents)[number]) {
  return document.blocks.flatMap((block) => block.sets);
}

function categoryTerms(
  document: (typeof documents)[number],
  set: ReturnType<typeof setsFor>[number],
) {
  const documentTerms = setsFor(document).flatMap((candidate) =>
    candidate.paths
      .filter((path) => path.kind === "theme" && path.term_id)
      .flatMap((path) =>
        candidate.source_unit_ids.map((sourceUnitId) => ({
          term_id: path.term_id,
          source_unit_id: sourceUnitId,
          section: candidate.theme,
          english: path.answer,
        })),
      ),
  );
  const documentTermsById = new Map(
    documentTerms.map((term) => [term.term_id, term]),
  );
  const sections = new Set(
    set.paths
      .filter((path) => path.kind === "theme")
      .map(
        (path) =>
          catalogTermsById.get(path.term_id ?? "")?.section ??
          documentTermsById.get(path.term_id ?? "")?.section,
      )
      .filter((section): section is string => Boolean(section)),
  );
  const fromCatalog = catalogTerms.filter(
    (term) =>
      set.source_unit_ids.includes(term.source_unit_id) &&
      (!sections.size || sections.has(term.section)),
  );
  const fromDocument = documentTerms.filter(
    (term) =>
      set.source_unit_ids.includes(term.source_unit_id) &&
      (!sections.size || sections.has(term.section)),
  );
  return [
    ...new Map(
      [...fromCatalog, ...fromDocument].map((term) => [term.term_id, term]),
    ).values(),
  ];
}

export async function GET(request: Request) {
  const developer = await requireDeveloper();
  if (!developer)
    return Response.json(
      { error: "Developer access required." },
      { status: 403 },
    );

  const requestedLevel =
    new URL(request.url).searchParams.get("level") ?? "A1+";
  if (
    !playableLevels.has(requestedLevel as (typeof documents)[number]["level"])
  ) {
    return Response.json({ error: "Unknown Strands level." }, { status: 400 });
  }

  const summaries = documents.map((document) => {
    const audits = setsFor(document).map((set) =>
      auditStrandsSet(set, categoryTerms(document, set)),
    );
    return {
      level: document.level,
      total: audits.length,
      passed: audits.filter((audit) => audit.passed).length,
      failed: audits.filter((audit) => !audit.passed).length,
      averageCoverage:
        Math.round(
          (audits.reduce((total, audit) => total + audit.coverage, 0) /
            audits.length) *
            10,
        ) / 10,
      averageFiller:
        Math.round(
          (audits.reduce((total, audit) => total + audit.fillerCells, 0) /
            audits.length) *
            10,
        ) / 10,
    };
  });
  const selectedDocument =
    documents.find((document) => document.level === requestedLevel) ?? a1Plus;
  const sets = setsFor(selectedDocument).map((set) => {
    const audit = auditStrandsSet(set, categoryTerms(selectedDocument, set));
    return {
      id: set.set_id,
      level: selectedDocument.level,
      block: set.block,
      theme: set.theme,
      generatorVersion: set.generator_version ?? "legacy",
      grid: set.grid,
      paths: set.paths.map((path) => ({
        kind: path.kind,
        word: path.letters,
        coords: path.path,
      })),
      passed: audit.passed,
      coverage: audit.coverage,
      fillerCells: audit.fillerCells,
      alternatePathWords: audit.alternatePathWords,
      sourceDecoys: audit.sourceDecoys,
      issues: audit.issues,
    };
  });

  return Response.json(
    {
      generatorVersion: STRANDS_GENERATOR_VERSION,
      summaries,
      sets,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
