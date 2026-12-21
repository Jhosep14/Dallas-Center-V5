"use client";
import { PageShell } from "@/views/modules/PageShell";

import { apiFetch } from "@/graphql/client";

import { useEffect, useMemo, useState } from "react";
import { levelRank } from "./games/shared/vocabulary/game-eligibility";
import { cx } from "@/styles/cx";
import { useAccount } from "./components/AccountProvider";
import {
  canPlay as canPlayPartyPop,
  PARTY_POP_MINIMUM_LEVEL,
} from "./games/party-pop/core.mjs";
import type { LearnerGameAssignment } from "./games/shared/assignments";
import type { ProgressionLevel } from "./games/shared/vocabulary/vocabulary.types";
import { getLocalizedGames } from "./games/data/games-data";
import { AccountBanner } from "./games/components/AccountBanner";
import { GameCard } from "./games/components/GameCard";
import styles from "./style/games.module.css";

const GAME_LEVEL_REQUIREMENTS: Record<string, ProgressionLevel> = {
  connections: "A1",
  strands: "A1",
  "deep-vocabulary": "A1",
  "hidden-words": "A1",
  "the-grammar": "A1",
  browser: "A1+",
  "processing-information": "A1+",
  "spelling-bee": "A2",
  wordle: "A2",
  "word-association": "B1",
  "party-pop": PARTY_POP_MINIMUM_LEVEL,
};

export function GamesCatalog() {
  const [query, setQuery] = useState("");
  const [assignmentState, setAssignmentState] = useState<{
    ownerId: string;
    items: LearnerGameAssignment[];
  }>({ ownerId: "", items: [] });
  const { activeLevel, locale, session, t } = useAccount();
  const games = useMemo(() => getLocalizedGames(locale), [locale]);

  useEffect(() => {
    if (!session?.id) {
      return;
    }
    const controller = new AbortController();
    void apiFetch("/api/game-assignments", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load game assignments.");
        const payload = (await response.json()) as {
          assignments?: LearnerGameAssignment[];
        };
        setAssignmentState({
          ownerId: session.id,
          items: payload.assignments ?? [],
        });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        setAssignmentState({ ownerId: session.id, items: [] });
      });
    return () => controller.abort();
  }, [session?.id]);

  const assignmentsByGame = useMemo(
    () =>
      new Map(
        (assignmentState.ownerId === session?.id
          ? assignmentState.items
          : []
        ).map((assignment) => [assignment.gameCode, assignment]),
      ),
    [assignmentState, session?.id],
  );

  // Filter games by search query; all games are visible in catalog
  const visibleGames = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    return games.filter((game) => {
      if (!trimmed) return true;
      const haystack =
        `${game.title} ${game.category} ${game.description} ${game.features.join(" ")}`.toLowerCase();
      return haystack.includes(trimmed);
    });
  }, [games, query]);

  const handleResetFilters = () => {
    setQuery("");
  };

  return (
    <section className={cx(styles, "games-dashboard")} id="Games-Dashboard">
      <AccountBanner onQueryChange={setQuery} query={query} />

      <div className={cx(styles, "games-grid")} id="games-grid">
        {visibleGames.map((game, index) => {
          const minLevel = GAME_LEVEL_REQUIREMENTS[game.id] || "A1";
          const assignment = assignmentsByGame.get(game.id);
          const effectiveLevel = assignment?.playableLevel ?? activeLevel;
          const levelAllowsGame =
            game.id === "party-pop"
              ? canPlayPartyPop("pre-intermediate", session?.level, {
                  developer: session?.role === "admin",
                })
              : (session?.role === "admin" && game.id !== "word-association") ||
                levelRank(effectiveLevel) >= levelRank(minLevel);
          const isAvailable = levelAllowsGame;

          return (
            <GameCard
              assignment={assignment}
              eager={index < 2}
              game={game}
              isAvailable={isAvailable}
              key={game.id}
              levelAllowsGame={levelAllowsGame}
              minLevel={minLevel}
            />
          );
        })}

        {visibleGames.length === 0 && (
          <div className={cx(styles, "games-empty-state")}>
            <span aria-hidden="true" className={cx(styles, "games-empty-icon")}>
              🎮
            </span>
            <h3 className={cx(styles, "games-empty-title")}>
              {t("No games found")}
            </h3>
            <p className={cx(styles, "games-empty-desc")}>
              {locale === "es"
                ? "Ningún juego coincide con tu búsqueda. Prueba otra palabra."
                : "No games matched your search criteria. Try another keyword."}
            </p>
            <button
              className={cx(styles, "games-empty-btn")}
              onClick={handleResetFilters}
              type="button"
            >
              {t("Clear Search")}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

export default function GamesPage() {
  return (
    <PageShell>
      <GamesCatalog />
    </PageShell>
  );
}
