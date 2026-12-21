"use client";

import { apiFetch } from "@/graphql/client";

import { ChevronDown, Gamepad2 } from "lucide-react";
import type { SyntheticEvent } from "react";
import { useState } from "react";
import { GAMES } from "@/views/games/data/games-data";
import type { GameHistoryRecord } from "./types";
import styles from "./users-manager.module.css";

const GAME_NAMES = new Map(GAMES.map((game) => [game.id, game.title]));

interface UserGameHistoryProps {
  readonly userId: string;
  readonly completedGames: number;
}

function gameName(code: string) {
  return (
    GAME_NAMES.get(code) ??
    code.replaceAll("-", " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
  );
}

function completionTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown time";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Lima",
  }).format(date);
}

export function UserGameHistory({
  userId,
  completedGames,
}: UserGameHistoryProps) {
  const [history, setHistory] = useState<GameHistoryRecord[]>([]);
  const [totalCount, setTotalCount] = useState(completedGames);
  const [state, setState] = useState<"idle" | "loading" | "loaded" | "error">(
    "idle",
  );

  const loadHistory = async (event: SyntheticEvent<HTMLDetailsElement>) => {
    if (!event.currentTarget.open || state === "loading" || state === "loaded")
      return;
    setState("loading");
    try {
      const response = await apiFetch(
        `/api/developer/users/${encodeURIComponent(userId)}/game-history`,
        {
          cache: "no-store",
        },
      );
      const payload = (await response.json()) as {
        history?: GameHistoryRecord[];
        totalCount?: number;
        error?: string;
      };
      if (!response.ok)
        throw new Error(payload.error || "Unable to load game history.");
      setHistory(payload.history ?? []);
      setTotalCount(payload.totalCount ?? completedGames);
      setState("loaded");
    } catch {
      setState("error");
    }
  };

  return (
    <details
      className={styles.historyDetails}
      onToggle={(event) => void loadHistory(event)}
    >
      <summary className={styles.historySummary}>
        <span className={styles.historySummaryLabel}>
          <Gamepad2 size={15} /> Completed game history
        </span>
        <span className={styles.historyCount}>{completedGames}</span>
        <ChevronDown
          aria-hidden="true"
          className={styles.historyChevron}
          size={16}
        />
      </summary>

      <div className={styles.historyPanel}>
        {state === "loading" && (
          <p className={styles.historyState}>Loading completed games…</p>
        )}
        {state === "error" && (
          <p className={styles.historyError}>
            Game history could not be loaded. Collapse and expand this section
            to try again.
          </p>
        )}
        {state === "loaded" && history.length === 0 && (
          <p className={styles.historyState}>No completed games yet.</p>
        )}
        {state === "loaded" && history.length > 0 && (
          <>
            <div className={styles.historyGrid} role="list">
              {history.map((item) => (
                <article
                  className={styles.historyItem}
                  key={item.id}
                  role="listitem"
                >
                  <div className={styles.historyItemTitle}>
                    <strong>{gameName(item.game_code)}</strong>
                    <span>+{item.points} pts</span>
                  </div>
                  <dl className={styles.historyMeta}>
                    <div>
                      <dt>Level</dt>
                      <dd>{item.playable_level}</dd>
                    </div>
                    <div>
                      <dt>Block</dt>
                      <dd>{item.block}</dd>
                    </div>
                    <div>
                      <dt>Score</dt>
                      <dd>
                        {item.score}/{item.max_score}
                      </dd>
                    </div>
                    <div>
                      <dt>Completed</dt>
                      <dd>{completionTime(item.attempted_at)}</dd>
                    </div>
                  </dl>
                  <p className={styles.historySetId}>{item.set_id}</p>
                </article>
              ))}
            </div>
            {totalCount > history.length && (
              <p className={styles.historyLimit}>
                Showing the latest {history.length} of {totalCount} completions.
              </p>
            )}
          </>
        )}
      </div>
    </details>
  );
}
