"use client";

import Image from "next/image";
import Link from "next/link";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import type { LearnerGameAssignment } from "@/views/games/shared/assignments";
import type { GameItem } from "@/views/games/types/catalog.types";
import styles from "./game-card.module.css";

interface GameCardProps {
  readonly game: GameItem;
  readonly eager?: boolean;
  readonly isAvailable?: boolean;
  readonly minLevel?: string;
  readonly levelAllowsGame?: boolean;
  readonly assignment?: LearnerGameAssignment;
}

export function GameCard({
  game,
  eager = false,
  isAvailable = true,
  minLevel,
  levelAllowsGame = true,
  assignment,
}: GameCardProps) {
  const { locale, t } = useAccount();
  const spanish = locale === "es" && game.id !== "word-association";
  const statusLabel =
    assignment && assignment.remainingSets > 0
      ? `${assignment.playableLevel} · ${spanish ? "Pendiente" : "Pending"} · ${assignment.remainingSets} ${spanish ? "series" : "sets"}`
      : null;

  const thumbnail = (
    <>
      {game.images.map((image, index) => (
        <Image
          alt={`${game.title} ${spanish ? "Juego" : "Game"}`}
          className={cx(
            styles,
            "game-thumb-img",
            game.images.length === 2 &&
              (index === 0 ? "game-thumb-light" : "game-thumb-dark"),
          )}
          key={image}
          src={image}
          width={300}
          height={300}
          loading={eager && game.images.length === 1 ? "eager" : "lazy"}
        />
      ))}
      {statusLabel && (
        <span
          className={cx(styles, "game-status-label", "game-status-pending")}
        >
          {statusLabel}
        </span>
      )}
    </>
  );

  return (
    <article
      className={cx(
        styles,
        "game-card",
        isAvailable ? "gameCardAvailable" : "gameCardLocked",
      )}
    >
      {/* CLICKABLE THUMBNAIL WRAPPER */}
      {isAvailable ? (
        <Link
          className={cx(styles, "game-thumb-wrapper")}
          href={game.href}
          onClick={
            game.id === "word-association"
              ? (event) => {
                  event.preventDefault();
                  window.location.assign(game.href);
                }
              : undefined
          }
          title={`${spanish ? "Jugar" : "Play"} ${game.title}`}
        >
          {thumbnail}
        </Link>
      ) : (
        <div
          aria-disabled="true"
          className={cx(styles, "game-thumb-wrapper game-thumb-disabled")}
        >
          {thumbnail}
        </div>
      )}

      <div className={cx(styles, "game-card-content")}>
        <div className={cx(styles, "game-header-box")}>
          <h2 className={cx(styles, "game-title")}>{game.title}</h2>
          <p className={cx(styles, "game-description")}>{game.description}</p>
        </div>

        <div className={cx(styles, "game-card-actions")}>
          {isAvailable ? (
            <Link
              className={cx(styles, "game-play-btn")}
              href={game.href}
              onClick={
                game.id === "word-association"
                  ? (event) => {
                      event.preventDefault();
                      window.location.assign(game.href);
                    }
                  : undefined
              }
            >
              {game.id === "word-association" ? "Play Now ▶" : t("Play Now ▶")}
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className={cx(styles, "game-play-btn game-play-btn-locked")}
            >
              {levelAllowsGame
                ? spanish
                  ? "No disponible"
                  : "Unavailable"
                : `${spanish ? "Requiere" : "Requires"} ${minLevel || "A2"}`}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
