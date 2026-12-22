"use client";

import { apiFetch } from "@/graphql/client";
import { requestGameStart } from "./useGameSession";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { useRoundSource } from "./round-source";
import {
  GAME_MINIMUM_LEVEL,
  getGameContentLevels,
  PLAYABLE_LEVELS,
} from "./vocabulary/game-eligibility";
import type {
  ProgressionLevel,
  VocabularyGameCode,
} from "./vocabulary/vocabulary.types";

export { PLAYABLE_LEVELS };

const PROGRESS_STORAGE_PREFIX = "dallas-games:progress:v1:";
export function useGameLevel(gameCode: VocabularyGameCode): ProgressionLevel {
  const levels = getGameContentLevels(gameCode);
  const { activeLevel, session } = useAccount();
  const source = useRoundSource();
  if (source) return source.level;
  const selectedLevel =
    session?.role === "student"
      ? (session.assignedGameLevels[gameCode] ?? activeLevel)
      : activeLevel;
  return levels.includes(selectedLevel)
    ? selectedLevel
    : (levels[0] ?? GAME_MINIMUM_LEVEL[gameCode]);
}

function progressSelection(
  game: string,
  level: ProgressionLevel,
  block: number,
  owner: string,
) {
  if (typeof window === "undefined")
    return { completed: [] as string[], failed: [] as string[] };
  try {
    const raw = window.localStorage.getItem(
      `${PROGRESS_STORAGE_PREFIX}${owner}:${game}:${level}`,
    );
    const snapshot = raw
      ? (JSON.parse(raw) as {
          completedSetIds?: unknown[];
          failedSetIds?: unknown[];
          completedSetIdsByBlock?: Record<string, unknown[]>;
          failedSetIdsByBlock?: Record<string, unknown[]>;
        })
      : null;
    const valid = (values: unknown[] | undefined) =>
      (values ?? []).filter(
        (value): value is string => typeof value === "string",
      );
    const legacyForBlock = (values: unknown[] | undefined) =>
      valid(values).filter((id) => id.includes(`-b${block}-`));
    return {
      completed: valid(snapshot?.completedSetIdsByBlock?.[String(block)]).length
        ? valid(snapshot?.completedSetIdsByBlock?.[String(block)])
        : legacyForBlock(snapshot?.completedSetIds),
      failed: valid(snapshot?.failedSetIdsByBlock?.[String(block)]).length
        ? valid(snapshot?.failedSetIdsByBlock?.[String(block)])
        : legacyForBlock(snapshot?.failedSetIds),
    };
  } catch {
    return { completed: [], failed: [] };
  }
}

export type PlayableSetEnvelope<T> = {
  schemaVersion: string;
  game: string;
  level: ProgressionLevel;
  block: number;
  set: {
    id: string;
    level: ProgressionLevel;
    block_id: number;
    progression_unit_ids: number[];
    source_unit_ids: Array<string | null>;
    source_refs: Array<Record<string, unknown>>;
    review_status: string;
    content: T;
  };
  setCount: number;
  minimumSetsPerBlock: number;
  selection?: "unplayed_block_set" | "failed_queue" | "replay_cycle";
  reviewMode?: boolean;
};

/**
 * Loads one round after hydration so a large game database never ships as a
 * client bundle. The legacy pilot content remains the deterministic SSR
 * fallback and is replaced with a fresh set in the browser.
 */
export function usePlayableSet<T>(
  game: string,
  level: ProgressionLevel,
  block: number,
  fallback: T,
) {
  const { session } = useAccount();
  const source = useRoundSource();
  const owner = session?.id ?? "guest";
  const contextKey = `${owner}:${game}:${level}:${block}`;
  const [content, setContent] = useState<T>(fallback);
  const [setId, setSetId] = useState<string | null>(null);
  const [setCount, setSetCount] = useState(0);
  const [loadedContextKey, setLoadedContextKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const currentSetId = useRef<string | null>(null);
  const latestRequest = useRef(0);
  const admin = session?.role === "admin";
  const authorizedContext = useRef(contextKey);

  const load = useCallback(
    async (replay = false) => {
      const requestId = ++latestRequest.current;
      setLoading(true);
      setError(null);
      try {
        if (admin && (replay || authorizedContext.current !== contextKey)) {
          const play = await requestGameStart(game, crypto.randomUUID());
          if (requestId !== latestRequest.current) return;
          if (!play.allowed) {
            setError(play.error || "Could not start another round.");
            return;
          }
          authorizedContext.current = contextKey;
        }
        const progress = progressSelection(game, level, block, owner);
        const query = new URLSearchParams({
          game,
          level,
          block: String(block),
        });
        if (progress.completed.length)
          query.set("completedSetIds", progress.completed.join(","));
        if (progress.failed.length)
          query.set("failedSetIds", progress.failed.join(","));
        if (currentSetId.current)
          query.set("excludeSetIds", currentSetId.current);
        const response = await apiFetch(
          `/api/game-content?${query.toString()}`,
          { cache: "no-store" },
        );
        if (!response.ok) {
          if (requestId !== latestRequest.current) return;
          setError(`Unable to load a ${level} exercise for block ${block}.`);
          return;
        }
        const payload = (await response.json()) as PlayableSetEnvelope<T>;
        if (requestId !== latestRequest.current) return;
        setContent(payload.set.content);
        setSetId(payload.set.id);
        setLoadedContextKey(contextKey);
        currentSetId.current = payload.set.id;
        setSetCount(payload.setCount);
      } catch {
        if (requestId !== latestRequest.current) return;
        setError(
          "The exercise could not be loaded. Check your connection and try again.",
        );
      } finally {
        if (requestId === latestRequest.current) setLoading(false);
      }
    },
    [admin, block, contextKey, game, level, owner],
  );

  // The request intentionally hydrates the client-only set after SSR.
  useEffect(() => {
    if (source) return;
    currentSetId.current = null;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    return () => {
      latestRequest.current += 1;
    };
  }, [load, source]);
  if (source)
    return {
      content: source.content as T,
      setId: source.setId,
      setCount: 1,
      loading: false,
      error: null,
      reload: async () => source.replay(),
    };
  const matchesActiveContext = loadedContextKey === contextKey;
  return {
    content,
    setId: matchesActiveContext ? setId : null,
    setCount: matchesActiveContext ? setCount : 0,
    loading,
    error,
    reload: () => {
      setLoadedContextKey(null);
      if (admin) return load(true);
      setError(
        "You have played this game today. Come back tomorrow for your next round.",
      );
      return Promise.resolve();
    },
  };
}
