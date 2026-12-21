import {
  databaseErrorResponse,
  getDatabase,
  runtimeSecret,
} from "../db/client";
import { getCuratedBrowserSearchExpression } from "../models/content-review/browser-search-expressions";
import type {
  BrowserCurrentImage,
  BrowserImageCandidate,
  BrowserImageReviewReading,
  BrowserImageReviewStatus,
} from "../models/content-review/types";
import { getBlockSets } from "../models/games/shared/content-registry";
import type { ProgressionLevel } from "../models/games/shared/vocabulary.types";

const BROWSER_LEVELS: ProgressionLevel[] = [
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
  set_id: string;
  search_query: string;
  status: BrowserImageReviewStatus;
  candidates_json: string;
  selected_candidate_json: string | null;
  updated_at: string;
};

type BrowserRawSet = {
  set_id: string;
  block: number;
  title: string;
  format: string;
  reading_word_count: number;
  reading_paragraphs: string[];
  images?: {
    reading_image?: {
      asset_id?: string;
      src?: string;
      alt?: string;
      creator?: string;
      license?: string;
      source_url?: string;
    };
  };
};

function parseCandidate(value: string | null) {
  if (!value) return null;
  try {
    return JSON.parse(value) as BrowserImageCandidate;
  } catch {
    return null;
  }
}

function parseCandidates(value: string | null) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed)
      ? (parsed.slice(0, 3) as BrowserImageCandidate[])
      : [];
  } catch {
    return [];
  }
}

function currentImage(set: BrowserRawSet): BrowserCurrentImage | null {
  const image = set.images?.reading_image;
  if (!image?.src) return null;
  return {
    src: image.src,
    alt: image.alt ?? `Reading image for ${set.title}`,
    creator: image.creator ?? "Dallas Center Games",
    license: image.license ?? "Current Browser asset",
  };
}

function browserInventory() {
  const readings: Array<{ level: ProgressionLevel; set: BrowserRawSet }> = [];
  for (const level of BROWSER_LEVELS) {
    for (const block of [1, 2, 3, 4]) {
      const registered = getBlockSets("browser", level, block);
      if (!registered) continue;
      for (const item of registered.sets)
        readings.push({ level, set: item.raw as unknown as BrowserRawSet });
    }
  }
  return readings;
}

function findReading(setId: string) {
  return browserInventory().find((item) => item.set.set_id === setId) ?? null;
}

function cleanQuery(value: unknown) {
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
  const maxPoolLength = Math.max(0, ...searches.map((items) => items.length));
  for (
    let index = 0;
    index < maxPoolLength && candidates.length < 3;
    index += 1
  ) {
    for (const items of searches) {
      const candidate = items[index];
      if (!candidate) continue;
      if (
        !candidates.some(
          (item) =>
            item.provider === candidate.provider && item.id === candidate.id,
        )
      ) {
        candidates.push(candidate);
      }
      if (candidates.length === 3) break;
    }
  }
  return candidates;
}

async function upsertReview(
  database: D1Database,
  values: {
    setId: string;
    level: ProgressionLevel;
    searchQuery: string;
    status: BrowserImageReviewStatus;
    candidates: BrowserImageCandidate[];
    selectedCandidate: BrowserImageCandidate | null;
  },
) {
  const now = new Date().toISOString();
  await database
    .prepare(
      `INSERT INTO browser_image_reviews
    (set_id, level, search_query, status, candidates_json, selected_candidate_json, updated_by_user_id, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(set_id) DO UPDATE SET level = excluded.level, search_query = excluded.search_query,
    status = excluded.status, candidates_json = excluded.candidates_json,
    selected_candidate_json = excluded.selected_candidate_json,
    updated_by_user_id = excluded.updated_by_user_id, updated_at = excluded.updated_at`,
    )
    .bind(
      values.setId,
      values.level,
      values.searchQuery,
      values.status,
      JSON.stringify(values.candidates),
      values.selectedCandidate
        ? JSON.stringify(values.selectedCandidate)
        : null,
      null,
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
        "SELECT set_id, search_query, status, candidates_json, selected_candidate_json, updated_at FROM browser_image_reviews",
      )
      .all<ReviewRow>();
    const reviewBySet = new Map(rows.results.map((row) => [row.set_id, row]));
    const readings: BrowserImageReviewReading[] = browserInventory().map(
      ({ level, set }) => {
        const review = reviewBySet.get(set.set_id);
        return {
          setId: set.set_id,
          level,
          block: set.block,
          title: set.title,
          format: set.format,
          readingWordCount: set.reading_word_count,
          readingParagraphs: set.reading_paragraphs,
          currentImage: currentImage(set),
          searchQuery:
            review?.search_query ??
            getCuratedBrowserSearchExpression(set.set_id, set.title),
          status: review?.status ?? "pending",
          candidates: parseCandidates(review?.candidates_json ?? null),
          selectedCandidate: parseCandidate(
            review?.selected_candidate_json ?? null,
          ),
          updatedAt: review?.updated_at ?? null,
        };
      },
    );
    return Response.json(
      { levels: BROWSER_LEVELS, readings },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return databaseErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json().catch(() => null)) as {
      setId?: unknown;
      query?: unknown;
    } | null;
    const setId = typeof payload?.setId === "string" ? payload.setId : "";
    const query = cleanQuery(payload?.query);
    const reading = findReading(setId);
    if (!reading)
      return Response.json(
        { error: "Browser reading not found." },
        { status: 404 },
      );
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
    const updatedAt = await upsertReview(database, {
      setId,
      level: reading.level,
      searchQuery: query,
      status: "pending",
      candidates,
      selectedCandidate: null,
    });
    return Response.json({
      setId,
      searchQuery: query,
      status: "pending",
      candidates,
      selectedCandidate: null,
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

export async function PATCH(request: Request) {
  try {
    const payload = (await request.json().catch(() => null)) as {
      setId?: unknown;
      action?: unknown;
      candidate?: unknown;
    } | null;
    const setId = typeof payload?.setId === "string" ? payload.setId : "";
    const action = payload?.action;
    const reading = findReading(setId);
    if (!reading)
      return Response.json(
        { error: "Browser reading not found." },
        { status: 404 },
      );
    if (action !== "approve" && action !== "discard")
      return Response.json(
        { error: "Action must be approve or discard." },
        { status: 400 },
      );

    const database = await getDatabase();
    const existing = await database
      .prepare(
        "SELECT search_query, candidates_json FROM browser_image_reviews WHERE set_id = ?",
      )
      .bind(setId)
      .first<Pick<ReviewRow, "search_query" | "candidates_json">>();
    if (!existing)
      return Response.json(
        { error: "Fetch image candidates before reviewing this reading." },
        { status: 409 },
      );
    const candidates = parseCandidates(existing.candidates_json);
    let selectedCandidate: BrowserImageCandidate | null = null;
    if (action === "approve") {
      const requested = cleanCandidate(payload?.candidate);
      selectedCandidate = requested
        ? (candidates.find(
            (candidate) =>
              candidate.provider === requested.provider &&
              candidate.id === requested.id,
          ) ?? null)
        : null;
      if (!selectedCandidate)
        return Response.json(
          { error: "Approve one of the three fetched candidates." },
          { status: 400 },
        );
      if (
        selectedCandidate.provider === "unsplash" &&
        selectedCandidate.downloadLocation
      ) {
        const downloadUrl = new URL(selectedCandidate.downloadLocation);
        if (
          downloadUrl.protocol !== "https:" ||
          downloadUrl.hostname !== "api.unsplash.com"
        )
          return Response.json(
            { error: "The Unsplash tracking URL is invalid." },
            { status: 400 },
          );
        const unsplashKey = await runtimeSecret("UNSPLASH_ACCESS_KEY");
        const tracked = await fetch(downloadUrl, {
          headers: { Authorization: `Client-ID ${unsplashKey}` },
          cache: "no-store",
        });
        if (!tracked.ok)
          return Response.json(
            {
              error: `Unsplash could not record the approved selection (${tracked.status}).`,
            },
            { status: 502 },
          );
      }
    }
    const status: BrowserImageReviewStatus =
      action === "approve" ? "approved" : "discarded";
    const savedCandidates = action === "discard" ? [] : candidates;
    const updatedAt = await upsertReview(database, {
      setId,
      level: reading.level,
      searchQuery: existing.search_query,
      status,
      candidates: savedCandidates,
      selectedCandidate,
    });
    return Response.json({
      setId,
      searchQuery: existing.search_query,
      status,
      candidates: savedCandidates,
      selectedCandidate,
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
