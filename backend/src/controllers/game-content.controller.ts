import { progressSnapshot } from "../models/games/shared/progress.model";
import { serveRound } from "../models/games/shared/rounds.model";

import { getDatabase } from "../db/client";
import { levelRank } from "../db/constants";
import { getAppSession } from "../models/auth/session";
import {
  getBlockSets,
  getGameContentLevels,
  isGameCode,
  normalizeContent,
} from "../models/games/shared/content-registry";
import { GUEST_GAME_LEVEL } from "../models/games/shared/eligibility";
import type { ProgressionLevel } from "../models/games/shared/vocabulary.types";

function ids(value: string | null) {
  return new Set((value ?? "").split(",").filter(Boolean).slice(0, 64));
}

function seededIndex(length: number, seedText: string | null) {
  if (length <= 1) return 0;
  let seed = Number(seedText);
  if (!Number.isFinite(seed)) seed = Date.now() + Math.random() * 1_000_000;
  const value = Math.abs(Math.sin(seed) * 10_000);
  return Math.floor((value - Math.floor(value)) * length);
}

async function hiddenContentWithApprovedImages(
  gameCode: string,
  level: ProgressionLevel,
  selected: { raw: unknown; content: unknown },
) {
  if (gameCode !== "hidden-words") return selected.content;
  try {
    const database = await getDatabase();
    const reviews = await database
      .prepare(
        "SELECT word_key, word, selected_candidate_json FROM hidden_word_image_reviews WHERE status = 'approved' OR word IS NOT NULL",
      )
      .all<{
        word_key: string;
        word: string;
        selected_candidate_json: string | null;
      }>();
    if (!reviews.results.length) return selected.content;
    const normalizeWord = (value: string) =>
      value.toLocaleLowerCase().trim().replace(/\s+/g, " ");
    type ApprovedCandidate = {
      provider?: string;
      id?: string;
      imageUrl?: string;
      alt?: string;
      creator?: string;
      creatorUrl?: string;
      sourceUrl?: string;
      license?: string;
    };
    const overrides = new Map(
      reviews.results.map((review) => {
        let candidate: ApprovedCandidate | null = null;
        if (review.selected_candidate_json) {
          try {
            candidate = JSON.parse(
              review.selected_candidate_json,
            ) as ApprovedCandidate;
          } catch {
            candidate = null;
          }
        }
        return [review.word_key, { word: review.word, candidate }] as const;
      }),
    );
    if (!overrides.size) return selected.content;
    const raw = JSON.parse(JSON.stringify(selected.raw)) as {
      word_pool?: Array<{ english: string; image?: Record<string, unknown> }>;
    };
    for (const word of raw.word_pool ?? []) {
      const override = overrides.get(normalizeWord(word.english));
      if (!override) continue;
      if (
        override.word &&
        normalizeWord(override.word) !== normalizeWord(word.english)
      )
        word.english = override.word;
      const candidate = override.candidate;
      if (!candidate?.imageUrl) continue;
      word.image = {
        asset_id: `approved-${candidate.provider ?? "photo"}-${candidate.id ?? "image"}`,
        src: candidate.imageUrl,
        alt: candidate.alt ?? `${word.english} photograph`,
        caption: `Approved ${candidate.provider ?? "photo"} image`,
        creator: candidate.creator,
        creator_url: candidate.creatorUrl,
        provider: candidate.provider,
        license: candidate.license,
        source_url: candidate.sourceUrl,
      };
    }
    return normalizeContent("hidden-words", level, raw as never);
  } catch {
    return selected.content;
  }
}

export async function GET(request: Request) {
  const session = await getAppSession();
  const params = new URL(request.url).searchParams;
  const gameCode = params.get("game") || params.get("gameId") || "";
  if (!isGameCode(gameCode))
    return Response.json({ error: "Unknown game content." }, { status: 404 });

  const eligibleLevels = getGameContentLevels(gameCode);
  const level = params.get("level") as ProgressionLevel | null;
  if (!level || !eligibleLevels.includes(level)) {
    return Response.json(
      {
        error: `Level ${level ?? "(missing)"} is not available for ${gameCode}.`,
        eligibleLevels,
      },
      { status: 400 },
    );
  }
  if (!session && level !== GUEST_GAME_LEVEL)
    return Response.json(
      {
        error: `Guest access is limited to ${GUEST_GAME_LEVEL}. Sign in or create an account to use another level.`,
        assignedLevel: GUEST_GAME_LEVEL,
      },
      { status: 403 },
    );
  if (session && !session.onboardingComplete)
    return Response.json(
      { error: "Complete your learner profile first." },
      { status: 403 },
    );
  if (session && session.role !== "admin") {
    const assignedLevel =
      session.role === "student"
        ? session.assignedGameLevels[gameCode]
        : undefined;
    const levelAllowed = assignedLevel
      ? level === assignedLevel
      : session.hasClassAccess
        ? levelRank(level) <= levelRank(session.level)
        : level === session.level;
    const expectedLevel = assignedLevel ?? session.level;
    if (!levelAllowed)
      return Response.json(
        {
          error: `This game is assigned at ${expectedLevel}.`,
          assignedLevel: expectedLevel,
        },
        { status: 403 },
      );
    if (!session.accessibleGameIds.includes(gameCode))
      return Response.json(
        { error: "This game is disabled or above your content level." },
        { status: 403 },
      );
  }
  const block = Number(params.get("block") ?? 1);
  if (!Number.isInteger(block) || block < 1 || block > 4)
    return Response.json(
      { error: "Block must be an integer from 1 to 4." },
      { status: 400 },
    );

  const savedProgress = session
    ? await progressSnapshot(gameCode, level, session.id)
    : null;
  if (savedProgress && block > savedProgress.block)
    return Response.json(
      { error: "Complete your current block before starting another." },
      { status: 403 },
    );
  const registered = getBlockSets(gameCode, level, block);
  if (!registered?.sets.length) {
    return Response.json(
      {
        error:
          "No reviewed exercise sets are available for this game, level, and block.",
        game: gameCode,
        level,
        block,
        eligibleLevels,
      },
      { status: 404 },
    );
  }

  const completed = savedProgress
    ? new Set(savedProgress.completedSetIdsByBlock[String(block)] || [])
    : ids(params.get("completedSetIds"));
  const failed = savedProgress
    ? new Set(savedProgress.failedSetIdsByBlock[String(block)] || [])
    : ids(params.get("failedSetIds"));
  const exclude = ids(params.get("excludeSetIds"));
  const unattempted = registered.sets.filter(
    ({ raw }) => !completed.has(raw.set_id) && !failed.has(raw.set_id),
  );
  const failedQueue = registered.sets.filter(({ raw }) =>
    failed.has(raw.set_id),
  );
  let candidates = unattempted.length
    ? unattempted
    : failedQueue.length
      ? failedQueue
      : registered.sets;
  const withoutCurrent = candidates.filter(
    ({ raw }) => !exclude.has(raw.set_id),
  );
  if (withoutCurrent.length) candidates = withoutCurrent;
  const selected =
    candidates[seededIndex(candidates.length, params.get("seed"))];
  const selection = unattempted.length
    ? "unplayed_block_set"
    : failedQueue.length
      ? "failed_queue"
      : "replay_cycle";
  const sourceRefs = selected.raw.source_unit_ids.map((unitId) => ({
    book_id: registered.file.source_book_id,
    book_title: registered.file.source_book_title,
    source_unit_id: unitId,
  }));
  const content =
    gameCode === "hidden-words"
      ? await hiddenContentWithApprovedImages(gameCode, level, selected)
      : selected.content;
  const envelope = {
    schemaVersion: registered.file.schema_version,
    game: gameCode,
    level,
    block,
    set: {
      id: selected.raw.set_id,
      level,
      block_id: block,
      progression_unit_ids: selected.raw.progression_units,
      source_unit_ids: selected.raw.source_unit_ids,
      source_refs: sourceRefs,
      review_status: registered.file.review_status,
      content,
    },
    setCount: registered.sets.length,
    minimumSetsPerBlock: registered.sets.length,
    selection,
    reviewMode:
      !["approved_for_pilot_runtime", "approved_for_runtime"].includes(
        registered.file.review_status,
      ) || selection === "failed_queue",
  };
  try {
    return Response.json(
      await serveRound(gameCode, level, selected.raw.set_id, envelope),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error: any) {
    return Response.json(
      { error: error.message },
      { status: error.status || 400 },
    );
  }
}
