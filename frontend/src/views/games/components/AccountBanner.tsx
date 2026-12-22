"use client";
import Link from "next/link";
import { ArrowRight, ClipboardCheck } from "lucide-react";

import type { ChangeEvent } from "react";
import { useEffect } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import {
  GUEST_GAME_LEVEL,
  PLAYABLE_LEVELS,
} from "@/views/games/shared/vocabulary/game-eligibility";
import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";
import styles from "./account-banner.module.css";

interface AccountBannerProps {
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
}

export function AccountBanner({ query, onQueryChange }: AccountBannerProps) {
  const {
    activeLevel,
    locale,
    openAuth,
    session,
    setDeveloperLevel,
    refreshSession,
    t,
  } = useAccount();
  const spanish = locale === "es";

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const handleLevelChange = (event: ChangeEvent<HTMLSelectElement>) => {
    setDeveloperLevel(event.target.value as ProgressionLevel);
  };

  const getInitials = (name: string) => {
    return name
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase();
  };

  return (
    <div className={cx(styles, "games-banner")} id="games-banner">
      <div className={cx(styles, "games-banner-bg-glow")} />

      {session ? (
        <div className={cx(styles, "account-banner-profile")}>
          <div className={cx(styles, "account-avatar")} aria-hidden="true">
            {getInitials(session.displayName)}
          </div>
          <div className={cx(styles, "account-banner-copy")}>
            <span className={cx(styles, "games-banner-badge")}>
              {session.role === "admin"
                ? `Admin`
                : spanish
                  ? {
                      visitor: "Visitante",
                      student: "Estudiante",
                      teacher: "Docente",
                      admin: "Admin",
                    }[session.role]
                  : session.role}
            </span>
            <h1 className={cx(styles, "games-banner-title")}>
              {session.displayName}
            </h1>
            <p className={cx(styles, "games-banner-subtitle")}>
              {session.role === "admin"
                ? spanish
                  ? "Prueba todos los juegos en cualquier nivel disponible, sin límite diario."
                  : "Test every game at any available level, with no daily limit."
                : spanish
                  ? `Tu nivel asignado es ${session.level}. Los juegos y contenidos se adaptan a este perfil.`
                  : `Your assigned learning level is ${session.level}. Games and content are matched to this profile.`}
            </p>
            <div className={cx(styles, "account-banner-stats")}>
              <span className={cx(styles, "account-stat")}>
                <small>{spanish ? "NIVEL ACTIVO" : "ACTIVE LEVEL"}</small>
                <strong>{activeLevel}</strong>
              </span>
              <span className={cx(styles, "account-stat")}>
                <small>{spanish ? "PUNTOS TOTALES" : "TOTAL POINTS"}</small>
                <strong>{session.totalPoints}</strong>
              </span>
              <span className={cx(styles, "account-stat")}>
                <small>{spanish ? "PUNTOS DIARIOS" : "DAILY POINTS"}</small>
                <strong>{session.dailyPoints}</strong>
              </span>
              {session.role === "admin" && (
                <label className={cx(styles, "developer-level-control")}>
                  <span>
                    {spanish ? "NIVEL DE CONTENIDO" : "CONTENT LEVEL"}
                  </span>
                  <select
                    aria-label={
                      spanish
                        ? "Elegir nivel de contenido de desarrollo"
                        : "Choose developer content level"
                    }
                    onChange={handleLevelChange}
                    value={activeLevel}
                  >
                    {PLAYABLE_LEVELS.map((level) => (
                      <option key={level} value={level}>
                        {level}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className={cx(styles, "account-banner-profile")}>
          <div
            className={cx(styles, "account-avatar account-avatar--guest")}
            aria-hidden="true"
          >
            {GUEST_GAME_LEVEL}
          </div>
          <div className={cx(styles, "account-banner-copy")}>
            <span className={cx(styles, "games-banner-badge")}>
              🎮 {spanish ? "Modo invitado" : "Guest mode"} · {GUEST_GAME_LEVEL}
            </span>
            <h1 className={cx(styles, "games-banner-title")}>
              {spanish
                ? `Juega en el nivel ${GUEST_GAME_LEVEL}`
                : `Play games at ${GUEST_GAME_LEVEL}`}
            </h1>
            <p className={cx(styles, "games-banner-subtitle")}>
              {spanish
                ? `Los juegos para invitados usan ${GUEST_GAME_LEVEL} por defecto. Puedes jugar dos juegos diferentes por día, una vez cada uno. Con una cuenta, puedes jugar cada juego una vez al día y guardar tu progreso.`
                : `Guest games use ${GUEST_GAME_LEVEL} by default. Play two different games per day, once each. With an account, play each game once per day and save your progress.`}
            </p>
            <button
              type="button"
              className={cx(styles, "account-banner-login")}
              onClick={openAuth}
            >
              {t("Log in or sign up")}
            </button>
          </div>
        </div>
      )}

      <div className={styles.actions}>
        {session?.role === "admin" && (
          <Link href="/games/assessment" className={styles.assessments}>
            <ClipboardCheck size={19} aria-hidden="true" />
            Assessment
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        )}
        <div className={cx(styles, "games-search-box")}>
          <span className={cx(styles, "games-search-icon")} aria-hidden="true">
            🔍
          </span>
          <input
            id="game-search-input"
            aria-label={spanish ? "Buscar juegos" : "Search games"}
            type="text"
            className={cx(styles, "games-search-input")}
            placeholder={
              spanish
                ? "Busca juegos por título o tema..."
                : "Search games by title or topic..."
            }
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
          />
        </div>
      </div>
    </div>
  );
}
