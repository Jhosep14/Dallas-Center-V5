"use client";

import type { CSSProperties } from "react";
import { cx } from "@/styles/cx";
import styles from "./matryoshka-doll.module.css";

export interface MatryoshkaDollProps {
  stageIndex: number; // 0 = Small, 1 = Med, 2 = Large, 3 = XL
  isOpen?: boolean;
  isReceiving?: boolean;
  isNesting?: boolean;
  isAbsorbed?: boolean;
  isWobbling?: boolean;
  totalCards?: number;
  savedCount?: number;
  scale?: number;
  className?: string;
  style?: CSSProperties;
}

const DOLL_CONFIGS = [
  {
    id: "doll_1_small",
    name: "Anya",
    sizeName: "Petite",
    width: 140,
    height: 202,
    topHeight: 89,
    botHeight: 113,
    cavityTop: 82,
    accent: "#38bdf8",
  },
  {
    id: "doll_2_med",
    name: "Daria",
    sizeName: "Medium",
    width: 156,
    height: 326,
    topHeight: 143,
    botHeight: 183,
    cavityTop: 138,
    accent: "#ec4899",
  },
  {
    id: "doll_3_large",
    name: "Katia",
    sizeName: "Grande",
    width: 184,
    height: 318,
    topHeight: 140,
    botHeight: 178,
    cavityTop: 134,
    accent: "#ef4444",
  },
  {
    id: "doll_4_xl",
    name: "Matryona",
    sizeName: "Imperial",
    width: 220,
    height: 336,
    topHeight: 148,
    botHeight: 188,
    cavityTop: 142,
    accent: "#06b6d4",
  },
];

export function MatryoshkaDoll({
  stageIndex,
  isOpen = false,
  isReceiving = false,
  isNesting = false,
  isAbsorbed = false,
  isWobbling = false,
  totalCards,
  savedCount = 0,
  scale = 1,
  className = "",
  style,
}: Readonly<MatryoshkaDollProps>) {
  const config =
    DOLL_CONFIGS[Math.min(Math.max(0, stageIndex), DOLL_CONFIGS.length - 1)];
  const dollSrc = `/assets/hidden-vocabulary/${config.id}.webp`;
  const topSrc = `/assets/hidden-vocabulary/${config.id}_top.webp`;
  const botSrc = `/assets/hidden-vocabulary/${config.id}_bottom.webp`;

  const stateClass = [
    isOpen ? "is-open" : "",
    isReceiving ? "is-receiving" : "",
    isNesting ? "is-nesting" : "",
    isAbsorbed ? "is-absorbed" : "",
    isWobbling ? "is-wobbling" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div
      className={cx(styles, "matryoshka-container", className)}
      style={
        {
          "--doll-width": `${config.width}px`,
          "--doll-height": `${config.height}px`,
          "--doll-scale": scale,
          "--doll-accent": config.accent,
          ...style,
        } as CSSProperties
      }
    >
      {/* Wooden Pedestal & Ambient Shadow */}
      <div className={cx(styles, "matryoshka-pedestal")}>
        <div className={cx(styles, "matryoshka-shadow")} />
        <div className={cx(styles, "matryoshka-disc")} />
      </div>

      {/* Interactive Doll Body Rig */}
      <div
        className={cx(
          styles,
          "matryoshka-doll-rig",
          `matryoshka-doll--stage-${stageIndex + 1}`,
          stateClass,
        )}
      >
        {isOpen || isReceiving ? (
          <div className={cx(styles, "matryoshka-split")}>
            {/* Top Half (Lid / Head) that lifts up and back */}
            <div
              className={cx(styles, "matryoshka-top-half")}
              style={{
                backgroundImage: `url('${topSrc}')`,
                height: `${config.topHeight}px`,
              }}
            >
              <div className={cx(styles, "matryoshka-lid-rim")} />
            </div>

            {/* Glowing Velvet / Wooden Inner Storage Cavity */}
            <div
              className={cx(styles, "matryoshka-inner-cavity")}
              style={{ top: `${config.cavityTop}px` }}
              aria-hidden="true"
            >
              <div className={cx(styles, "matryoshka-cavity-glow")} />
              <div className={cx(styles, "matryoshka-cavity-sparks")} />
            </div>

            {/* Bottom Half (Body Base) */}
            <div
              className={cx(styles, "matryoshka-bot-half")}
              style={{
                backgroundImage: `url('${botSrc}')`,
                height: `${config.botHeight}px`,
              }}
            />
          </div>
        ) : (
          /* Full Closed Doll */
          <div
            className={cx(styles, "matryoshka-full-body")}
            style={{
              backgroundImage: `url('${dollSrc}')`,
            }}
          />
        )}
      </div>

      {/* Progress Gems / Storage Beads */}
      {totalCards !== undefined && totalCards > 0 && (
        <div
          className={cx(styles, "matryoshka-progress-beads")}
          aria-label={`Doll progress: ${savedCount} of ${totalCards}`}
        >
          {Array.from({ length: totalCards }, (_, i) => {
            const isFilled = i < savedCount;
            const isLatest = i === savedCount - 1 && isReceiving;
            return (
              <span
                key={i}
                className={cx(
                  styles,
                  "matryoshka-bead",
                  isFilled && "is-filled",
                  isLatest && "is-active-pulse",
                )}
              />
            );
          })}
        </div>
      )}

      {/* Doll Nameplate */}
      <div className={cx(styles, "matryoshka-nameplate")}>
        <span className={cx(styles, "matryoshka-doll-name")}>
          {config.name}
        </span>
        <span className={cx(styles, "matryoshka-doll-tier")}>
          {config.sizeName} · {stageIndex + 1}/4
        </span>
      </div>
    </div>
  );
}
