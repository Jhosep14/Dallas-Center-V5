import {
  databaseErrorResponse,
  getDatabase,
  runtimeSecret,
} from "../db/client";
import { recordAudit } from "../models/audit.model";
import { getAppSession } from "../models/auth/session";
import { getLegacyHiddenWordSelection } from "../models/content-review/legacy-hidden-word-selections";
import type {
  BrowserImageCandidate,
  BrowserImageReviewStatus,
} from "../models/content-review/types";
import { getBlockSets } from "../models/games/shared/content-registry";
import type { ProgressionLevel } from "../models/games/shared/vocabulary.types";

const LEVELS: ProgressionLevel[] = [
  "A1",
  "A1+",
  "A2",
  "A2+",
  "B1",
  "B1+",
  "B2",
  "B2+",
];
const PROVIDERS = ["unsplash", "pexels"] as const;
const MAX_QUERY_LENGTH = 120;

type ReviewRow = {
  word_key: string;
  word: string;
  search_query: string;
  status: BrowserImageReviewStatus;
  candidates_json: string;
  selected_candidate_json: string | null;
  updated_at: string;
};
type WordOccurrence = {
  level: ProgressionLevel;
  block: number;
  setId: string;
  termId: string;
  topic: string | null;
  src: string;
  alt: string;
  creator: string | null;
  license: string | null;
};
type WordEntry = {
  wordKey: string;
  word: string;
  occurrences: WordOccurrence[];
};

function wordKey(value: string) {
  return value.toLocaleLowerCase().trim().replace(/\s+/g, " ");
}
function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
function cleanQuery(value: unknown) {
  return typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").slice(0, MAX_QUERY_LENGTH)
    : "";
}
function cleanWord(value: unknown) {
  return typeof value === "string"
    ? value.trim().replace(/\s+/g, " ").slice(0, MAX_QUERY_LENGTH)
    : "";
}
function cleanCandidate(value: unknown): BrowserImageCandidate | null {
  if (!value || typeof value !== "object") return null;
  const item = value as Partial<BrowserImageCandidate>;
  if (!PROVIDERS.includes(item.provider as (typeof PROVIDERS)[number]))
    return null;
  const required = [
    item.id,
    item.previewUrl,
    item.imageUrl,
    item.sourceUrl,
    item.alt,
    item.creator,
    item.license,
  ];
  if (required.some((field) => typeof field !== "string" || !field.trim()))
    return null;
  return item as BrowserImageCandidate;
}
function attributedUnsplashUrl(value: string) {
  const url = new URL(value);
  url.searchParams.set("utm_source", "dallas_center_games");
  url.searchParams.set("utm_medium", "referral");
  return url.toString();
}

async function searchUnsplash(
  query: string,
  key: string,
): Promise<BrowserImageCandidate[]> {
  const url = new URL("https://api.unsplash.com/search/photos");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "6");
  url.searchParams.set("orientation", "landscape");
  const response = await fetch(url, {
    headers: { Authorization: `Client-ID ${key}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Unsplash returned ${response.status}.`);
  const payload = (await response.json()) as {
    results?: Array<{
      id: string;
      alt_description?: string | null;
      description?: string | null;
      urls?: { small?: string; regular?: string };
      links?: { html?: string; download_location?: string };
      user?: { name?: string; links?: { html?: string } };
    }>;
  };
  return (payload.results ?? []).flatMap((item) =>
    item.urls?.small && item.urls.regular
      ? [
          {
            provider: "unsplash" as const,
            id: item.id,
            previewUrl: item.urls.small,
            imageUrl: item.urls.regular,
            sourceUrl: attributedUnsplashUrl(
              item.links?.html ?? "https://unsplash.com",
            ),
            alt: item.alt_description ?? item.description ?? query,
            creator: item.user?.name ?? "Unsplash photographer",
            creatorUrl: attributedUnsplashUrl(
              item.user?.links?.html ?? "https://unsplash.com",
            ),
            license: "Unsplash License",
            downloadLocation: item.links?.download_location,
          },
        ]
      : [],
  );
}

async function searchPexels(
  query: string,
  key: string,
): Promise<BrowserImageCandidate[]> {
  const url = new URL("https://api.pexels.com/v1/search");
  url.searchParams.set("query", query);
  url.searchParams.set("per_page", "6");
  url.searchParams.set("orientation", "landscape");
  const response = await fetch(url, {
    headers: { Authorization: key },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Pexels returned ${response.status}.`);
  const payload = (await response.json()) as {
    photos?: Array<{
      id: number;
      alt?: string;
      url?: string;
      photographer?: string;
      photographer_url?: string;
      src?: { medium?: string; large?: string };
    }>;
  };
  return (payload.photos ?? []).flatMap((item) =>
    item.src?.medium && item.src.large
      ? [
          {
            provider: "pexels" as const,
            id: String(item.id),
            previewUrl: item.src.medium,
            imageUrl: item.src.large,
            sourceUrl: item.url ?? "https://www.pexels.com",
            alt: item.alt ?? query,
            creator: item.photographer ?? "Pexels photographer",
            creatorUrl: item.photographer_url,
            license: "Pexels License",
          },
        ]
      : [],
  );
}

function interleave(searches: BrowserImageCandidate[][]) {
  const candidates: BrowserImageCandidate[] = [];
  const max = Math.max(0, ...searches.map((items) => items.length));
  for (let index = 0; index < max && candidates.length < 3; index += 1)
    for (const items of searches) {
      const item = items[index];
      if (
        item &&
        !candidates.some(
          (candidate) =>
            candidate.provider === item.provider && candidate.id === item.id,
        )
      )
        candidates.push(item);
      if (candidates.length === 3) break;
    }
  return candidates;
}

function inventory(includeAll = false) {
  const byWord = new Map<string, WordEntry>();
  for (const level of LEVELS)
    for (const block of [1, 2, 3, 4]) {
      const registered = getBlockSets("hidden-words", level, block);
      if (!registered) continue;
      for (const item of registered.sets) {
        const raw = item.raw as unknown as {
          set_id: string;
          block: number;
          topics?: Array<{ topic: string; term_ids: string[] }>;
          word_pool?: Array<{
            term_id: string;
            english: string;
            image?: {
              src?: string;
              alt?: string;
              creator?: string;
              license?: string;
            };
          }>;
        };
        const topics = new Map(
          (raw.topics ?? []).flatMap((topic) =>
            topic.term_ids.map((termId) => [termId, topic.topic] as const),
          ),
        );
        for (const word of raw.word_pool ?? []) {
          if (!includeAll && !word.image?.src?.endsWith(".svg")) continue;
          const key = wordKey(word.english);
          const entry = byWord.get(key) ?? {
            wordKey: key,
            word: word.english,
            occurrences: [],
          };
          entry.occurrences.push({
            level,
            block: raw.block,
            setId: raw.set_id,
            termId: word.term_id,
            topic: topics.get(word.term_id) ?? null,
            src: word.image?.src ?? "",
            alt: word.image?.alt ?? "",
            creator: word.image?.creator ?? null,
            license: word.image?.license ?? null,
          });
          byWord.set(key, entry);
        }
      }
    }
  return [...byWord.values()].sort((a, b) => a.word.localeCompare(b.word));
}

async function saveReview(
  database: D1Database,
  actorUserId: string | null,
  values: {
    wordKey: string;
    word: string;
    searchQuery: string;
    status: BrowserImageReviewStatus;
    candidates: BrowserImageCandidate[];
    selectedCandidate: BrowserImageCandidate | null;
  },
) {
  const now = new Date().toISOString();
  await database
    .prepare(
      `INSERT INTO hidden_word_image_reviews (word_key, word, search_query, status, candidates_json, selected_candidate_json, updated_by_user_id, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(word_key) DO UPDATE SET word = excluded.word, search_query = excluded.search_query, status = excluded.status,
    candidates_json = excluded.candidates_json, selected_candidate_json = excluded.selected_candidate_json,
    updated_by_user_id = excluded.updated_by_user_id, updated_at = excluded.updated_at`,
    )
    .bind(
      values.wordKey,
      values.word,
      values.searchQuery,
      values.status,
      JSON.stringify(values.candidates),
      values.selectedCandidate
        ? JSON.stringify(values.selectedCandidate)
        : null,
      actorUserId,
      now,
    )
    .run();
  return now;
}

export async function GET() {
  try {
    const database = await getDatabase();
    const rows = await database
      .prepare(
        "SELECT word_key, word, search_query, status, candidates_json, selected_candidate_json, updated_at FROM hidden_word_image_reviews",
      )
      .all<ReviewRow>();
    const reviewByWord = new Map(
      rows.results.map((row) => [row.word_key, row]),
    );
    const words = inventory(true)
      .filter(
        (entry) =>
          reviewByWord.has(entry.wordKey) ||
          entry.occurrences.some(
            (occurrence) => occurrence.src.endsWith(".svg") || !occurrence.src,
          ),
      )
      .map((entry) => {
        const review = reviewByWord.get(entry.wordKey);
        const word = review?.word?.trim() || entry.word;
        return {
          ...entry,
          originalWord: entry.word,
          word,
          wordEdited: word !== entry.word,
          occurrenceCount: entry.occurrences.length,
          levels: [...new Set(entry.occurrences.map((item) => item.level))],
          currentImage: entry.occurrences[0]?.src
            ? {
                src: entry.occurrences[0].src,
                alt: entry.occurrences[0].alt,
                creator: entry.occurrences[0].creator,
                license: entry.occurrences[0].license,
              }
            : null,
          searchQuery: review?.search_query ?? `${word} realistic photo`,
          status: review?.status ?? "pending",
          candidates: parseJson<BrowserImageCandidate[]>(
            review?.candidates_json ?? null,
            [],
          ).slice(0, 3),
          selectedCandidate: parseJson<BrowserImageCandidate | null>(
            review?.selected_candidate_json ?? null,
            null,
          ),
          legacySelectedCandidate: getLegacyHiddenWordSelection(entry.wordKey),
          updatedAt: review?.updated_at ?? null,
        };
      });
    return Response.json(
      {
        words,
        total: words.length,
        affectedOccurrences: words.reduce(
          (sum, word) => sum + word.occurrenceCount,
          0,
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return databaseErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const actor = await getAppSession();
    const payload = (await request.json().catch(() => null)) as {
      wordKey?: unknown;
      query?: unknown;
    } | null;
    const key = typeof payload?.wordKey === "string" ? payload.wordKey : "";
    const entry = inventory(true).find((item) => item.wordKey === key);
    if (!entry)
      return Response.json(
        { error: "Hidden Words concept not found." },
        { status: 404 },
      );
    const query = cleanQuery(payload?.query);
    if (!query)
      return Response.json(
        { error: "Add an image search phrase." },
        { status: 400 },
      );
    const [unsplashKey, pexelsKey] = await Promise.all([
      runtimeSecret("UNSPLASH_ACCESS_KEY"),
      runtimeSecret("PEXELS_API_KEY"),
    ]);
    const searches = await Promise.allSettled([
      unsplashKey
        ? searchUnsplash(query, unsplashKey)
        : Promise.reject(new Error("Unsplash is not configured.")),
      pexelsKey
        ? searchPexels(query, pexelsKey)
        : Promise.reject(new Error("Pexels is not configured.")),
    ]);
    const candidates = interleave(
      searches.map((result) =>
        result.status === "fulfilled" ? result.value : [],
      ),
    );
    const warnings = searches.flatMap((result) =>
      result.status === "rejected"
        ? [
            result.reason instanceof Error
              ? result.reason.message
              : "Image provider failed.",
          ]
        : [],
    );
    if (candidates.length !== 3)
      return Response.json(
        {
          error:
            warnings.join(" ") ||
            "The providers did not return three usable image candidates.",
        },
        { status: 502 },
      );
    const database = await getDatabase();
    const existing = await database
      .prepare("SELECT word FROM hidden_word_image_reviews WHERE word_key = ?")
      .bind(entry.wordKey)
      .first<{ word: string }>();
    const reviewWord = existing?.word?.trim() || entry.word;
    const updatedAt = await saveReview(database, actor?.id ?? null, {
      wordKey: entry.wordKey,
      word: reviewWord,
      searchQuery: query,
      status: "pending",
      candidates,
      selectedCandidate: null,
    });
    return Response.json({
      wordKey: entry.wordKey,
      word: reviewWord,
      searchQuery: query,
      status: "pending",
      candidates,
      selectedCandidate: null,
      updatedAt,
    });
  } catch (error) {
    if (error instanceof SyntaxError)
      return Response.json(
        { error: "Invalid request format." },
        { status: 400 },
      );
    return databaseErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const actor = await getAppSession();
    const payload = (await request.json().catch(() => null)) as {
      wordKey?: unknown;
      action?: unknown;
      candidate?: unknown;
      word?: unknown;
    } | null;
    const key = typeof payload?.wordKey === "string" ? payload.wordKey : "";
    const entry = inventory(true).find((item) => item.wordKey === key);
    if (!entry)
      return Response.json(
        { error: "Hidden Words concept not found." },
        { status: 404 },
      );
    if (payload?.action === "rename") {
      const replacement = cleanWord(payload.word);
      if (!replacement)
        return Response.json(
          { error: "Add a replacement word or phrase." },
          { status: 400 },
        );
      const database = await getDatabase();
      const updatedAt = await saveReview(database, actor?.id ?? null, {
        wordKey: key,
        word: replacement,
        searchQuery: `${replacement} realistic photo`,
        status: "pending",
        candidates: [],
        selectedCandidate: null,
      });
      await recordAudit(
        actor?.id ?? null,
        "hidden.image.word_renamed",
        "hidden_word",
        key,
        { originalWord: entry.word, replacement },
      );
      return Response.json({
        wordKey: key,
        word: replacement,
        searchQuery: `${replacement} realistic photo`,
        status: "pending",
        candidates: [],
        selectedCandidate: null,
        updatedAt,
      });
    }
    if (payload?.action !== "approve" && payload?.action !== "discard")
      return Response.json(
        { error: "Action must be approve, discard, or rename." },
        { status: 400 },
      );
    const database = await getDatabase();
    const existing = await database
      .prepare(
        "SELECT word, search_query, candidates_json FROM hidden_word_image_reviews WHERE word_key = ?",
      )
      .bind(key)
      .first<{ word: string; search_query: string; candidates_json: string }>();
    if (!existing)
      return Response.json(
        { error: "Fetch image candidates before reviewing this word." },
        { status: 409 },
      );
    const candidates = parseJson<BrowserImageCandidate[]>(
      existing.candidates_json,
      [],
    );
    let selected: BrowserImageCandidate | null = null;
    const warnings: string[] = [];
    if (payload.action === "approve") {
      const requested = cleanCandidate(payload.candidate);
      selected = requested
        ? (candidates.find(
            (candidate) =>
              candidate.provider === requested.provider &&
              candidate.id === requested.id,
          ) ?? null)
        : null;
      if (!selected)
        return Response.json(
          { error: "Approve one of the three fetched candidates." },
          { status: 400 },
        );
      if (selected.provider === "unsplash" && selected.downloadLocation) {
        const downloadUrl = new URL(selected.downloadLocation);
        if (
          downloadUrl.protocol !== "https:" ||
          downloadUrl.hostname !== "api.unsplash.com"
        )
          return Response.json(
            { error: "The Unsplash tracking URL is invalid." },
            { status: 400 },
          );
        try {
          const keyValue = await runtimeSecret("UNSPLASH_ACCESS_KEY");
          const tracked = await fetch(downloadUrl, {
            headers: { Authorization: `Client-ID ${keyValue}` },
            cache: "no-store",
          });
          if (!tracked.ok)
            warnings.push(
              `Unsplash tracking returned ${tracked.status}; the image was still approved.`,
            );
        } catch {
          warnings.push(
            "Unsplash tracking was unavailable; the image was still approved.",
          );
        }
      }
    }
    const status: BrowserImageReviewStatus =
      payload.action === "approve" ? "approved" : "discarded";
    const updatedAt = await saveReview(database, actor?.id ?? null, {
      wordKey: key,
      word: existing.word,
      searchQuery: existing.search_query,
      status,
      candidates: status === "discarded" ? [] : candidates,
      selectedCandidate: selected,
    });
    await recordAudit(
      actor?.id ?? null,
      `hidden.image.${status}`,
      "hidden_word",
      key,
      { word: existing.word, selectedAsset: selected?.id ?? null },
    );
    return Response.json({
      wordKey: key,
      word: existing.word,
      searchQuery: existing.search_query,
      status,
      candidates: status === "discarded" ? [] : candidates,
      selectedCandidate: selected,
      updatedAt,
      warnings,
    });
  } catch (error) {
    if (error instanceof SyntaxError)
      return Response.json(
        { error: "Invalid request format." },
        { status: 400 },
      );
    return databaseErrorResponse(error);
  }
}
