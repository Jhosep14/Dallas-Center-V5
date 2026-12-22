"use client";

import Link from "next/link";
import { useEffect, useRef, type CSSProperties } from "react";
import type { PathNode } from "../data/path-nodes";
import { readPathScore } from "../data/path-scores";
import { activityLabel } from "../data/path-types";
import styles from "./activity-card.module.css";

interface ActivityCardProps {
  node: PathNode;
  es: boolean;
  userId?: string | null;
  onSignIn?: () => void;
  onClose: () => void;
}

export function ActivityCard({
  node,
  es,
  userId,
  onSignIn,
  onClose,
}: ActivityCardProps) {
  const card = useRef<HTMLDivElement>(null);
  const { activity, state } = node;

  useEffect(() => {
    card.current
      ?.querySelector<HTMLElement>("a, button")
      ?.focus({ preventScroll: true });
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element;
      if (
        !card.current?.contains(target) &&
        !target.closest("[data-path-node]")
      )
        onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [onClose]);

  // Open on the side with more breathing room so lower cubes are never covered.
  const openOnRight = node.xPercent <= 50;
  const lastScore =
    activity.kind === "game"
      ? (activity.lastScore ?? readPathScore(userId, activity.id))
      : null;

  const formattedScore = lastScore
    ? lastScore.total > 1
      ? `${lastScore.correct}/${lastScore.total} (${Math.round((lastScore.correct / lastScore.total) * 100)}%)`
      : `${Math.round((lastScore.correct / lastScore.total) * 100)}%`
    : null;

  const cardStyle = {
    top: node.yPx,
    "--node-x": `${node.xPercent}%`,
    "--card-color": node.color,
  } as CSSProperties;

  return (
    <div
      ref={card}
      role="group"
      aria-label={activity.title}
      className={`${styles.card} ${openOnRight ? styles.cardRight : styles.cardLeft}`}
      style={cardStyle}
    >
      <span className={styles.label}>{activityLabel(activity, es)}</span>
      <strong className="text-lg leading-tight">{activity.title}</strong>
      {formattedScore && (
        <span className={styles.scoreBadge}>
          {es ? "Última puntuación:" : "Last score:"} {formattedScore}
        </span>
      )}
      {onSignIn ? (
        <button type="button" className={styles.action} onClick={onSignIn}>
          {es ? "Iniciar sesión" : "Sign in"}
        </button>
      ) : state === "locked" ? (
        <p className="text-sm">
          {es
            ? "Completa la actividad anterior para desbloquearla."
            : "Complete the previous activity to unlock it."}
        </p>
      ) : (
        <Link href={`/path/${activity.id}`} className={styles.action}>
          {state === "done"
            ? es
              ? "Repetir"
              : "Play again"
            : es
              ? "Empezar"
              : "Start"}
        </Link>
      )}
    </div>
  );
}
