export interface PathActivityScore {
  correct: number;
  total: number;
}

const STORAGE_PREFIX = "dallas-path:last-scores:";

function storageKey(userId: string) {
  return `${STORAGE_PREFIX}${userId}`;
}

export function savePathScore(
  userId: string | null | undefined,
  activityId: string,
  correct: number,
  total: number,
) {
  if (!userId || total < 1) return;
  try {
    const key = storageKey(userId);
    const raw = window.localStorage.getItem(key);
    const map = (raw ? JSON.parse(raw) : {}) as Record<
      string,
      PathActivityScore
    >;
    map[activityId] = { correct, total };
    window.localStorage.setItem(key, JSON.stringify(map));
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

export function readPathScore(
  userId: string | null | undefined,
  activityId: string,
): PathActivityScore | null {
  if (!userId || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, PathActivityScore>;
    const entry = map[activityId];
    if (
      !entry ||
      typeof entry.correct !== "number" ||
      typeof entry.total !== "number" ||
      entry.total < 1
    ) {
      return null;
    }
    return entry;
  } catch {
    return null;
  }
}
