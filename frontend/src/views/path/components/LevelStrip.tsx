"use client";

import { Lock } from "lucide-react";
import type { ProgressionLevel } from "@/graphql/types";
import type { PathData } from "../data/path-types";
import styles from "./level-strip.module.css";

interface LevelStripProps {
  levels: PathData["levels"];
  active: ProgressionLevel;
  es: boolean;
  placement?: "start" | "end";
  onSelect: (level: ProgressionLevel) => void;
}

export function LevelStrip({
  levels,
  active,
  es,
  placement = "start",
  onSelect,
}: LevelStripProps) {
  const isEnd = placement === "end";
  const heading = isEnd
    ? es
      ? `Fin del nivel ${active}`
      : `End of ${active}`
    : es
      ? "Niveles del camino"
      : "Path levels";
  const subtitle = isEnd
    ? es
      ? "Cambia a otro nivel disponible para continuar."
      : "Switch to another available level to keep going."
    : es
      ? `Estás en el nivel ${active}`
      : `Current level: ${active}`;

  return (
    <section
      className={`${styles.wrap} ${isEnd ? styles.wrapEnd : styles.wrapStart}`}
      aria-label={es ? "Selector de niveles" : "Level selector"}
    >
      <div className={styles.card}>
        <div className={styles.header}>
          <span className={styles.eyebrow}>{heading}</span>
          <span className={styles.subtitle}>{subtitle}</span>
        </div>

        <nav
          className={styles.list}
          aria-label={es ? "Niveles disponibles" : "Available levels"}
        >
          {levels.map(({ id, locked }) => (
            <button
              key={id}
              type="button"
              disabled={locked}
              aria-current={id === active ? "true" : undefined}
              aria-label={
                locked ? `${id}, ${es ? "bloqueado" : "locked"}` : undefined
              }
              className={styles.level}
              onClick={() => onSelect(id)}
            >
              {locked && (
                <Lock size={12} strokeWidth={2.5} aria-hidden="true" />
              )}
              <span>{id}</span>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
