import { runtimeBinding } from "../../../db/client";
import type { Segment } from "./core.mjs";
import topicReferences from "./topic-references.json";
import references from "./travel-references.json";
import {
  TRAVEL_SCORING_TOPIC,
  travelCandidateForms,
  travelLexiconShard,
  type TravelDecision,
} from "./travelScoring.mjs";

const MAX_FORMS = 24;
const MAX_EMBEDDINGS = 40;
const MAX_LOOKUP_SHARDS = 28;
const MAX_VECTOR_IDS_PER_READ = 20;
const MONTHLY_VECTOR_READS = 600;
const DAILY_EMBEDDING_BATCHES = 150;
const travelReferenceIds = [
  ...references.travel.map(
    (_, index) => `${references.version}-travel-${index + 1}`,
  ),
  ...references.other.map(
    (_, index) => `${references.version}-other-${index + 1}`,
  ),
];

const additionalDefinitions: Record<string, string[]> = {
  "baggage carousel": [
    "a moving belt where passengers collect checked luggage after a flight",
  ],
  "luggage carousel": [
    "a moving belt where passengers collect checked luggage after a flight",
  ],
  turnstile: [
    "a gate that admits one passenger at a time at a station entrance",
  ],
};
const additionalCanonical: Record<string, string> = {
  "luggage carousel": "baggage carousel",
};
const additionalTopics: Record<
  string,
  { positive: string[]; negative: string[] }
> = topicReferences.topics;
const OFF_TOPIC = -1;
const UNCHECKED = -2;

type CacheRow = {
  term: string;
  canonical: string | null;
  milli_points: number | null;
};
type Shard = Record<string, string[]>;
type EnglishEvidence = { english: string[]; excluded: string[] };
type Assets = { fetch: (request: Request) => Promise<Response> };
type ScoringBackend = {
  embed: (inputs: string[]) => Promise<number[][]>;
  loadReferences: (ids: string[], topicId: string) => Promise<number[][]>;
  asset: (path: string) => Promise<Response>;
  hosted: boolean;
};

function localEndpoint() {
  return process.env.NODE_ENV === "development" &&
    process.env.WORD_ASSOCIATION_LOCAL_EMBEDDINGS === "1"
    ? "http://127.0.0.1:8767"
    : null;
}

async function scoringBackend(): Promise<ScoringBackend | null> {
  const [ai, index, assets] = await Promise.all([
    runtimeBinding<Ai>("AI"),
    runtimeBinding<Vectorize>("TRAVEL_VECTORS"),
    runtimeBinding<Assets>("ASSETS"),
  ]);
  if (ai && index && assets) {
    return {
      hosted: true,
      embed: async (inputs) => {
        const result = await ai.run(
          references.model as "@cf/baai/bge-small-en-v1.5",
          { text: inputs, pooling: "cls" },
        );
        if (!("data" in result) || !Array.isArray(result.data))
          throw new Error("Embedding response was incomplete.");
        return result.data;
      },
      loadReferences: async (ids) => {
        const byId = new Map<string, number[]>();
        for (
          let start = 0;
          start < ids.length;
          start += MAX_VECTOR_IDS_PER_READ
        ) {
          const vectors = await index.getByIds(
            ids.slice(start, start + MAX_VECTOR_IDS_PER_READ),
          );
          for (const { id, values } of vectors)
            byId.set(id, Array.from(values));
        }
        return ids.map((id) => byId.get(id) ?? []);
      },
      asset: (path) =>
        assets.fetch(new Request(`https://word-association.local${path}`)),
    };
  }
  const local = localEndpoint();
  if (!local) return null;
  return {
    hosted: false,
    embed: async (inputs) => {
      const response = await fetch(`${local}/embed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inputs),
        signal: AbortSignal.timeout(4_000),
      });
      if (!response.ok)
        throw new Error("Local embedding service is unavailable.");
      return (await response.json()) as number[][];
    },
    loadReferences: async (_ids, topicId) => {
      const response = await fetch(
        `${local}/references?topic=${encodeURIComponent(topicId)}`,
        { signal: AbortSignal.timeout(2_000) },
      );
      if (!response.ok)
        throw new Error("Local reference vectors are unavailable.");
      return (await response.json()) as number[][];
    },
    asset: (path) =>
      fetch(`${local}${path}`, { signal: AbortSignal.timeout(2_000) }),
  };
}

function nounVariants(term: string): string[] {
  if (term.endsWith("ies")) return [term.slice(0, -3) + "y", term.slice(0, -1)];
  if (/(?:ches|shes|sses|xes|zes|oes)$/.test(term))
    return [term.slice(0, -2), term.slice(0, -1)];
  if (term.endsWith("s") && !/(?:ss|us|is)$/.test(term))
    return [term.slice(0, -1)];
  return [];
}

function normVector(vector: number[]) {
  if (vector.length !== references.dimensions || !vector.every(Number.isFinite))
    throw new Error("Invalid embedding dimensions.");
  const magnitude = Math.sqrt(
    vector.reduce((sum, value) => sum + value * value, 0),
  );
  if (!Number.isFinite(magnitude) || magnitude === 0)
    throw new Error("Invalid embedding magnitude.");
  return vector.map((value) => value / magnitude);
}

function bestSimilarity(vector: number[], anchors: number[][]) {
  return Math.max(
    ...anchors.map((anchor) =>
      anchor.reduce((sum, value, index) => sum + value * vector[index], 0),
    ),
  );
}

type TopicVectors = { positive: number[][]; negative: number[][] };
const referenceCache = new Map<string, TopicVectors>();

async function reserveBudget(
  database: D1Database,
  period: string,
  maximum: number,
  units = 1,
) {
  if (units > maximum) return false;
  const result = await database
    .prepare(
      `INSERT INTO word_association_travel_budget (month, batches) VALUES (?, ?)
     ON CONFLICT(month) DO UPDATE SET batches = word_association_travel_budget.batches + excluded.batches
     WHERE word_association_travel_budget.batches <= ?`,
    )
    .bind(period, units, maximum - units)
    .run();
  return result.meta.changes === 1;
}

async function loadTopicVectors(
  database: D1Database,
  backend: ScoringBackend,
  topicId: string,
  version: string,
  referenceIds: string[],
  positiveCount: number,
  month: string,
) {
  if (backend.hosted) {
    const cached = referenceCache.get(version);
    if (cached) return cached;
    const reads = Math.ceil(referenceIds.length / MAX_VECTOR_IDS_PER_READ);
    if (!(await reserveBudget(database, month, MONTHLY_VECTOR_READS, reads)))
      return null;
  }
  const anchors = await backend.loadReferences(referenceIds, topicId);
  if (anchors.length !== referenceIds.length)
    throw new Error("Topic reference vectors are incomplete.");
  const vectors = {
    positive: anchors.slice(0, positiveCount).map(normVector),
    negative: anchors.slice(positiveCount).map(normVector),
  };
  // Cache only completed reads. Cloudflare binding I/O belongs to its request.
  if (backend.hosted) referenceCache.set(version, vectors);
  return vectors;
}

function toDecision(row: CacheRow): TravelDecision {
  if (row.canonical === null || row.milli_points === null)
    return { status: "excluded" };
  if (row.milli_points === OFF_TOPIC) return { status: "off-topic" };
  if (row.milli_points === UNCHECKED) return { status: "unchecked" };
  return {
    status: "accepted",
    entry: {
      word: row.canonical,
      cefr: null,
      place: false,
      multiplier: 1,
      similarity: row.milli_points / 1000,
      milliPoints: row.milli_points,
    },
  };
}

export async function resolveTravelTerms(
  database: D1Database,
  segments: Segment[],
  topicId = TRAVEL_SCORING_TOPIC,
) {
  const resolved = new Map<string, TravelDecision>();
  const travel = topicId === TRAVEL_SCORING_TOPIC;
  const topic = Object.hasOwn(additionalTopics, topicId)
    ? additionalTopics[topicId]
    : undefined;
  const referenceIds = travel
    ? travelReferenceIds
    : topic && [
        ...topic.positive.map(
          (_, index) =>
            `${topicReferences.version}-${topicId}-positive-${index + 1}`,
        ),
        ...topic.negative.map(
          (_, index) =>
            `${topicReferences.version}-${topicId}-negative-${index + 1}`,
        ),
      ];
  const positiveCount = travel
    ? references.travel.length
    : (topic?.positive.length ?? 0);
  const candidateForms = travelCandidateForms(segments, topicId);
  const forms = candidateForms.slice(0, MAX_FORMS);
  if (!forms.length) return { resolved, incomplete: false };
  if (!referenceIds) return { resolved, incomplete: true };

  try {
    const backend = await scoringBackend();
    if (!backend) return { resolved, incomplete: true };
    const asset = backend.asset;

    const cacheVersion = travel
      ? references.version
      : `${topicReferences.version}-${topicId}`;
    const version = backend.hosted ? cacheVersion : `${cacheVersion}-local`;
    const placeholders = forms.map(() => "?").join(", ");
    const cached = (
      await database
        .prepare(
          `SELECT term, canonical, milli_points FROM word_association_travel_cache WHERE version = ? AND term IN (${placeholders})`,
        )
        .bind(version, ...forms)
        .all<CacheRow>()
    ).results;
    const cachedForms = new Set(cached.map((row) => row.term));
    for (const row of cached) resolved.set(row.term, toDecision(row));
    const misses = forms.filter((form) => !cachedForms.has(form));
    if (!misses.length)
      return { resolved, incomplete: candidateForms.length > forms.length };

    const shards = new Map<string, Promise<unknown>>();
    function readShard<T>(folder: string, term: string): Promise<T | null> {
      const path = `/assets/word-association/${folder}/${travelLexiconShard(term)}.json`;
      let shard = shards.get(path);
      if (!shard) {
        if (shards.size === MAX_LOOKUP_SHARDS) return Promise.resolve(null);
        shard = asset(path).then(async (response) => {
          if (!response.ok)
            throw new Error("Vocabulary lookup asset unavailable.");
          return response.json();
        });
        shards.set(path, shard);
      }
      return shard as Promise<T>;
    }
    const glossary = async (term: string) => {
      if (travel && Object.hasOwn(additionalDefinitions, term))
        return additionalDefinitions[term];
      const shard = await readShard<Shard>("lexicon-2025", term);
      return shard && (Object.hasOwn(shard, term) ? shard[term] : []);
    };

    // Bound the number of asset requests on the free Worker. Distinct suffix
    // forms may require a second shard for the singular.
    const pending = misses.slice(0, 16);
    const entries = await Promise.all(
      pending.map(async (term) => {
        const exact = await glossary(term);
        // A one-word entry can be a noun only in a different sense. Exact
        // phrase entries take priority and the relevance check uses their gloss.
        if (!exact || exact.length)
          return {
            term,
            canonical: travel ? (additionalCanonical[term] ?? term) : term,
            glosses: exact,
          };
        for (const variant of nounVariants(term)) {
          const glosses = await glossary(variant);
          if (!glosses || glosses.length)
            return {
              term,
              canonical: travel
                ? (additionalCanonical[variant] ?? variant)
                : variant,
              glosses,
            };
        }
        const words = term
          .split(" ")
          .filter(
            (word, index, list) =>
              index === 0 ||
              index === list.length - 1 ||
              !["of", "the", "to", "in", "on", "and"].includes(word),
          );
        const evidence = await Promise.all(
          words.map(async (word) => {
            const shard = await readShard<EnglishEvidence>(
              "english-evidence-v1",
              word,
            );
            if (!shard) return null;
            if (shard.excluded.includes(word)) return "excluded";
            if (shard.english.includes(word)) return "english";
            return "unknown";
          }),
        );
        if (evidence.some((item) => item === null))
          return { term, canonical: term, glosses: null };
        const last = evidence.at(-1);
        const eligible =
          last === "english" &&
          evidence.every((item) => item === "english" || item === "excluded");
        // Regular plurals of a phrase can have English evidence even when the
        // full phrase and its singular are absent from the dictionary.
        if (
          words.length === 1 ||
          evidence.slice(0, -1).some((item) => item === "unknown")
        )
          return { term, canonical: term, glosses: eligible ? [""] : [] };
        const singular = nounVariants(words[words.length - 1])[0];
        if (!singular)
          return { term, canonical: term, glosses: eligible ? [""] : [] };
        const shard = await readShard<EnglishEvidence>(
          "english-evidence-v1",
          singular,
        );
        const canonical = term.slice(0, term.lastIndexOf(" ") + 1) + singular;
        if (shard?.english.includes(singular))
          return { term, canonical, glosses: [""] };
        return {
          term,
          canonical: term,
          glosses: eligible ? [""] : shard ? [] : null,
        };
      }),
    );

    const inputs = new Map<string, number>();
    const candidates: {
      term: string;
      canonical: string;
      indexes: number[];
      senseCount: number;
    }[] = [];
    const outcomes: CacheRow[] = [];
    let incomplete =
      candidateForms.length > forms.length || misses.length > pending.length;
    const inputsByTerm = entries
      .map(({ term, canonical, glosses }) => {
        if (!glosses) {
          incomplete = true;
          return null;
        }
        if (!glosses.length) {
          outcomes.push({ term, canonical: null, milli_points: null });
          return null;
        }
        // The English check passed. Retain that distinction if inference is
        // unavailable or this candidate cannot fit in the remaining batch.
        resolved.set(term, { status: "unchecked" });
        const candidate = {
          term,
          canonical,
          indexes: [] as number[],
          senseCount: glosses.length,
        };
        candidates.push(candidate);
        return {
          candidate,
          texts: glosses.map((gloss) =>
            gloss ? `${canonical}: ${gloss}` : canonical,
          ),
        };
      })
      .filter((entry) => entry !== null);
    // Give each candidate a first comparison before spending the remaining
    // batch on alternate dictionary senses.
    for (let sense = 0; sense < 6; sense += 1) {
      for (const { candidate, texts } of inputsByTerm) {
        const text = texts[sense];
        if (!text) continue;
        if (!inputs.has(text) && inputs.size < MAX_EMBEDDINGS)
          inputs.set(text, inputs.size);
        const index = inputs.get(text);
        if (index !== undefined) candidate.indexes.push(index);
      }
    }
    if (inputs.size) {
      const day = new Date().toISOString().slice(0, 10);
      if (
        backend.hosted &&
        !(await reserveBudget(database, day, DAILY_EMBEDDING_BATCHES))
      ) {
        return { resolved, incomplete: true };
      }
      const anchors = await loadTopicVectors(
        database,
        backend,
        topicId,
        version,
        referenceIds,
        positiveCount,
        day.slice(0, 7),
      );
      if (!anchors) return { resolved, incomplete: true };
      const vectors = await backend.embed([...inputs.keys()]);
      if (vectors.length !== inputs.size)
        throw new Error("Topic candidate vectors are incomplete.");
      const scores = vectors.map((values) => {
        const vector = normVector(values);
        const similarity = bestSimilarity(vector, anchors.positive);
        const margin = similarity - bestSimilarity(vector, anchors.negative);
        return { similarity, margin };
      });

      for (const { term, canonical, indexes, senseCount } of candidates) {
        const senses = indexes.map((index) => scores[index]);
        const similarity = Math.max(
          0,
          ...senses
            .filter(
              (sense) =>
                sense.similarity >= references.minimumSimilarity &&
                sense.margin >= references.minimumMargin,
            )
            .map((sense) => sense.similarity),
        );
        if (!similarity && indexes.length < senseCount) {
          incomplete = true;
          continue;
        }
        const offTopic = senses.every(
          (sense) => sense.margin <= 0 || sense.similarity < 0.6,
        );
        outcomes.push({
          term,
          canonical,
          milli_points: similarity
            ? Math.round(similarity * 1000)
            : offTopic
              ? OFF_TOPIC
              : UNCHECKED,
        });
      }
    }

    if (outcomes.length) {
      const values = outcomes.map(() => "(?, ?, ?, ?)").join(", ");
      await database
        .prepare(
          `INSERT INTO word_association_travel_cache (version, term, canonical, milli_points) VALUES ${values}
         ON CONFLICT(version, term) DO NOTHING`,
        )
        .bind(
          ...outcomes.flatMap((row) => [
            version,
            row.term,
            row.canonical,
            row.milli_points,
          ]),
        )
        .run();
      for (const row of outcomes) resolved.set(row.term, toDecision(row));
    }
    return { resolved, incomplete };
  } catch (error) {
    console.warn(
      "Topic relevance lookup was unavailable:",
      error instanceof Error ? error.message : error,
    );
    return { resolved, incomplete: true };
  }
}
