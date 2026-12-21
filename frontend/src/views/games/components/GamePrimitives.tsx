"use client";
import layout from "./game-primitives.module.css";

// A full document navigation is required when leaving the cross-origin-isolated speech game.
/* eslint-disable @next/next/no-location-assign-relative-destination */
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useAccount } from "@/views/components/AccountProvider";

export function GameBackLink({
  dark = true,
  english = false,
  fullNavigation = false,
}: {
  dark?: boolean;
  english?: boolean;
  fullNavigation?: boolean;
}) {
  const { locale } = useAccount();
  const className = dark ? layout.backDark : layout.backLight;
  return (
    <Link
      className={`group ${className}`}
      href="/games"
      onClick={
        fullNavigation
          ? (event) => {
              event.preventDefault();
              window.location.assign("/games");
            }
          : undefined
      }
      aria-label={
        locale === "es" && !english
          ? "Volver a la biblioteca de juegos"
          : "Return to game library"
      }
      title={
        locale === "es" && !english
          ? "Volver a la biblioteca de juegos"
          : "Return to game library"
      }
    >
      <ArrowLeft
        className="size-[21px] transition-transform duration-200 group-hover:-translate-x-0.5"
        aria-hidden="true"
        strokeWidth={1.8}
      />
    </Link>
  );
}

export function Lives({
  count,
  max = 3,
  label = "lives",
}: {
  count: number;
  max?: number;
  label?: string;
}) {
  const { locale } = useAccount();
  const localizedLabel = locale === "es" && label === "lives" ? "vidas" : label;
  return (
    <div
      className={layout.lives}
      data-game-lives
      aria-label={
        locale === "es"
          ? `${count} ${localizedLabel} restantes`
          : `${count} ${localizedLabel} remaining`
      }
    >
      {Array.from({ length: max }, (_, index) => {
        const isActive = index < count;
        return (
          <svg
            key={index}
            className={layout.lifeIcon}
            data-active={isActive}
            viewBox="0 0 24 22"
            aria-hidden="true"
          >
            <path d="M12 20.25 2.75 11C-2.2 6.05 1.32.75 6.02.75c2.36 0 4.29 1.24 5.98 3.22C13.69 1.99 15.62.75 17.98.75c4.7 0 8.22 5.3 3.27 10.25L12 20.25Z" />
          </svg>
        );
      })}
    </div>
  );
}

export function ScoreLabel({
  score,
  prefix = "SCORE",
}: {
  score: number;
  prefix?: string;
}) {
  const { locale } = useAccount();
  const localizedPrefix =
    locale === "es"
      ? prefix === "SCORE"
        ? "PUNTOS"
        : prefix === "POINTS"
          ? "PUNTOS"
          : prefix
      : prefix;
  return (
    <span className={layout.timer} data-score-label>
      <span>{localizedPrefix}</span>{" "}
      <strong className="text-[17px] tracking-[.02em] text-[#ffd33d] [text-shadow:0_0_12px_rgba(255,204,39,.32)] max-[760px]:text-[15px]">
        {score}
      </strong>
    </span>
  );
}

export function KeyboardHint({ children }: { children: React.ReactNode }) {
  return <span className={layout.keycap}>{children}</span>;
}

export function ResultActions({ onRestart }: { onRestart: () => void }) {
  const { t } = useAccount();
  return (
    <div
      className="mt-[26px] flex justify-center gap-3 max-[520px]:grid"
      data-result-actions
    >
      <button className={layout.actionButton} onClick={onRestart}>
        {t("PLAY AGAIN")}
      </button>
    </div>
  );
}

export function ResultDialog({
  eyebrow,
  title,
  summary,
  onRestart,
  children,
}: Readonly<{
  eyebrow: string;
  title: string;
  summary: string;
  onRestart: () => void;
  children?: React.ReactNode;
}>) {
  return (
    <div
      className={layout.backdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-result-title"
    >
      <section className={layout.dialog}>
        <span className="block text-[10px] leading-[1.2] tracking-[.15em] text-[#e9ca58]">
          {eyebrow}
        </span>
        <h2 id="game-result-title" className={layout.dialogTitle}>
          {title}
        </h2>
        <p className="text-[13px] leading-[1.45] text-[#c9c7c0]">{summary}</p>
        {children}
        <ResultActions onRestart={onRestart} />
      </section>
    </div>
  );
}
