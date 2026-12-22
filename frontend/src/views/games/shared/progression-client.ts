"use client";

import { apiFetch } from "@/graphql/client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { useRoundSource } from "./round-source";
import type { ProgressionLevel } from "./vocabulary/vocabulary.types";

export const PROGRESSION_THRESHOLD = 0.85;
export const MINIMUM_SETS_PER_BLOCK = 8;
const STORAGE_PREFIX = "dallas-games:progress:v1:";

export type GameProgressSnapshot = {
  level: ProgressionLevel;
  block: number;
  completedSetIds: string[];
  failedSetIds: string[];
  completedSetIdsByBlock: Record<string, string[]>;
  failedSetIdsByBlock: Record<string, string[]>;
  reviewMode: boolean;
  updatedAt: string;
};

type RoundAttempt = {
  id: string;
  setId: string;
  block: number;
  correct: number;
  total: number;
  passed: boolean;
  attemptedAt: string;
};

function key(game: string, level: ProgressionLevel, owner: string) {
  return `${STORAGE_PREFIX}${owner}:${game}:${level}`;
}

function defaultSnapshot(level: ProgressionLevel): GameProgressSnapshot {
  return {
    level,
    block: 1,
    completedSetIds: [],
    failedSetIds: [],
    completedSetIdsByBlock: {},
    failedSetIdsByBlock: {},
    reviewMode: false,
    updatedAt: new Date(0).toISOString(),
  };
}

function blockForSetId(setId: string) {
  return setId.match(/-b([1-4])-/)?.[1] ?? null;
}

function migrateByBlock(ids: string[]) {
  return ids.reduce<Record<string, string[]>>((result, id) => {
    const block = blockForSetId(id);
    if (block) result[block] = [...(result[block] ?? []), id];
    return result;
  }, {});
}

function readSnapshot(game: string, level: ProgressionLevel, owner: string) {
  if (typeof window === "undefined") return defaultSnapshot(level);
  try {
    const stored = window.localStorage.getItem(key(game, level, owner));
    if (!stored) return defaultSnapshot(level);
    const parsed = JSON.parse(stored) as Partial<GameProgressSnapshot>;
    const completedSetIds = Array.isArray(parsed.completedSetIds)
      ? parsed.completedSetIds
      : [];
    const failedSetIds = Array.isArray(parsed.failedSetIds)
      ? parsed.failedSetIds
      : [];
    return {
      ...defaultSnapshot(level),
      ...parsed,
      level,
      completedSetIds,
      failedSetIds,
      completedSetIdsByBlock:
        parsed.completedSetIdsByBlock ?? migrateByBlock(completedSetIds),
      failedSetIdsByBlock:
        parsed.failedSetIdsByBlock ?? migrateByBlock(failedSetIds),
    };
  } catch {
    return defaultSnapshot(level);
  }
}

function writeSnapshot(
  game: string,
  level: ProgressionLevel,
  snapshot: GameProgressSnapshot,
  owner: string,
) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      key(game, level, owner),
      JSON.stringify(snapshot),
    );
  } catch {
    /* private browsing or storage disabled */
  }
}

/** LocalStorage contains only a compact progress queue; exercise content stays server-side. */
export function useGameProgress(
  game: string,
  level: ProgressionLevel,
  { waitForSnapshot = false } = {},
) {
  const { refreshSession, session } = useAccount();
  const source = useRoundSource();
  const owner = session?.id ?? "guest";
  const [snapshot, setSnapshot] = useState<GameProgressSnapshot>(() =>
    defaultSnapshot(level),
  );
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    if (source) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSnapshot(readSnapshot(game, level, owner));
    let active = true;
    if (owner !== "guest")
      void apiFetch(
        `/api/progress?game=${encodeURIComponent(game)}&level=${encodeURIComponent(level)}`,
      )
        .then(async (response) => {
          if (!response.ok) return;
          const payload = await response.json();
          if (active && payload.snapshot) {
            setSnapshot(payload.snapshot);
            writeSnapshot(game, level, payload.snapshot, owner);
          }
        })
        .catch(() => undefined)
        .finally(() => {
          if (active && waitForSnapshot) setHydrated(true);
        });
    if (!waitForSnapshot || owner === "guest") setHydrated(true);
    return () => {
      active = false;
    };
  }, [game, level, owner, waitForSnapshot]);

  const persist = useCallback(
    (next: GameProgressSnapshot, attempt?: RoundAttempt) => {
      setSnapshot(next);
      writeSnapshot(game, level, next, owner);
      if (typeof navigator !== "undefined" && navigator.onLine) {
        void apiFetch("/api/progress", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ game, ...next, attempt }),
        })
          .then(async (response) => {
            if (!response.ok || !attempt?.passed) return;
            const result = (await response.json()) as { persisted?: boolean };
            if (result.persisted) await refreshSession();
          })
          .catch(() => undefined);
      }
    },
    [game, level, owner, refreshSession],
  );

  const recordSet = useCallback(
    (
      setId: string,
      correct: number,
      total: number,
      setsInBlock = MINIMUM_SETS_PER_BLOCK,
      threshold = PROGRESSION_THRESHOLD,
      allowFailedSets = false,
    ) => {
      const passed = total > 0 && correct / total >= threshold;
      const activeBlock = String(snapshot.block);
      const completed = new Set(
        snapshot.completedSetIdsByBlock[activeBlock] ?? [],
      );
      const failed = new Set(snapshot.failedSetIdsByBlock[activeBlock] ?? []);
      if (passed) {
        completed.add(setId);
        failed.delete(setId);
      } else {
        failed.add(setId);
        completed.delete(setId);
      }
      const required = Math.ceil(setsInBlock * threshold);
      const shouldAdvance =
        snapshot.block < 4 &&
        completed.size >= required &&
        (allowFailedSets || failed.size === 0);
      const completedSetIdsByBlock = {
        ...snapshot.completedSetIdsByBlock,
        [activeBlock]: [...completed],
      };
      const failedSetIdsByBlock = {
        ...snapshot.failedSetIdsByBlock,
        [activeBlock]: [...failed],
      };
      const nextBlock = shouldAdvance ? snapshot.block + 1 : snapshot.block;
      const nextKey = String(nextBlock);
      const next: GameProgressSnapshot = {
        ...snapshot,
        block: nextBlock,
        completedSetIds: completedSetIdsByBlock[nextKey] ?? [],
        failedSetIds: failedSetIdsByBlock[nextKey] ?? [],
        completedSetIdsByBlock,
        failedSetIdsByBlock,
        reviewMode: !shouldAdvance && failed.size > 0,
        updatedAt: new Date().toISOString(),
      };
      persist(next, {
        id: crypto.randomUUID(),
        setId,
        block: snapshot.block,
        correct,
        total,
        passed,
        attemptedAt: next.updatedAt,
      });
      return passed;
    },
    [persist, snapshot],
  );

  const unlockNextBlock = useCallback(
    (setIdsInBlock: string[]) => {
      const activeBlock = String(snapshot.block);
      const completed = new Set(
        snapshot.completedSetIdsByBlock[activeBlock] ?? [],
      );
      const failed = new Set(snapshot.failedSetIdsByBlock[activeBlock] ?? []);
      const completionRate = setIdsInBlock.length
        ? setIdsInBlock.filter((id) => completed.has(id)).length /
          setIdsInBlock.length
        : 0;
      if (
        completionRate < PROGRESSION_THRESHOLD ||
        setIdsInBlock.some((id) => failed.has(id))
      )
        return false;
      const block = Math.min(4, snapshot.block + 1);
      persist({
        ...snapshot,
        block,
        completedSetIds: snapshot.completedSetIdsByBlock[String(block)] ?? [],
        failedSetIds: snapshot.failedSetIdsByBlock[String(block)] ?? [],
        reviewMode: false,
        updatedAt: new Date().toISOString(),
      });
      return true;
    },
    [persist, snapshot],
  );

  const enterReviewMode = useCallback(
    () =>
      persist({
        ...snapshot,
        reviewMode: true,
        updatedAt: new Date().toISOString(),
      }),
    [persist, snapshot],
  );
  const controller = {
    snapshot,
    hydrated,
    recordSet,
    unlockNextBlock,
    enterReviewMode,
  };
  if (!source) return controller;
  const sourced: typeof controller = {
    snapshot: { ...defaultSnapshot(source.level), block: source.block },
    hydrated: true,
    recordSet: (
      _setId,
      correct,
      total,
      _setsInBlock,
      threshold = PROGRESSION_THRESHOLD,
    ) => {
      source.report(correct, total);
      return total > 0 && correct / total >= threshold;
    },
    unlockNextBlock: () => false,
    enterReviewMode: () => undefined,
  };
  return sourced;
}

export type GameProgressController = ReturnType<typeof useGameProgress>;

/** Records one completed round exactly once. Failed sets stay queued for the active block. */
export function useRecordRoundOutcome(
  progress: GameProgressController,
  game: string,
  level: ProgressionLevel,
  setId: string | null,
  outcome: string | null,
  correct: number,
  total: number,
  setsInBlock = MINIMUM_SETS_PER_BLOCK,
  threshold = PROGRESSION_THRESHOLD,
  allowFailedSets = false,
) {
  const lastAttempt = useRef<string | null>(null);

  useEffect(() => {
    if (!outcome) {
      lastAttempt.current = null;
      return;
    }
    const attemptId = `${setId ?? `${game}:${level}:fallback`}:${outcome}`;
    if (lastAttempt.current === attemptId) return;
    lastAttempt.current = attemptId;
    progress.recordSet(
      setId ?? `${game}:${level}:fallback`,
      correct,
      total,
      setsInBlock,
      threshold,
      allowFailedSets,
    );
  }, [
    allowFailedSets,
    correct,
    game,
    level,
    outcome,
    progress,
    setId,
    setsInBlock,
    threshold,
    total,
  ]);
}
