"use client";

import Link from "next/link";
import {
  useEffect,
  useRef,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import type {
  PathEvaluationMedia,
  PathSectionEvaluation,
} from "../data/path-nodes";
import styles from "./section-evaluation.module.css";

function subscribeReducedMotion(callback: () => void) {
  const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function EvaluationVisual({
  media,
  alt,
  className,
}: {
  media: PathEvaluationMedia;
  alt: string;
  className?: string;
}) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    () => false,
  );

  if (media.kind === "video" && !reducedMotion) {
    return (
      <video
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
        poster={media.posterSrc}
        aria-label={alt}
        className={className}
      >
        <source src={media.movSrc} type='video/mp4; codecs="hvc1"' />
        <source src={media.webmSrc} type="video/webm" />
      </video>
    );
  }

  const src = media.kind === "video" ? media.posterSrc : media.src;
  return (
    <img
      src={src}
      alt={alt}
      width={176}
      height={176}
      className={className}
      draggable={false}
    />
  );
}

interface SectionEvaluationProps {
  evaluation: PathSectionEvaluation;
  level: string;
  open: boolean;
  es: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export function SectionEvaluation({
  evaluation,
  level,
  open,
  es,
  onToggle,
  onClose,
}: SectionEvaluationProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    cardRef.current
      ?.querySelector<HTMLElement>("a, button")
      ?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointer = (event: PointerEvent) => {
      const target = event.target as Element;
      if (
        !cardRef.current?.contains(target) &&
        !target.closest(`[data-eval-unit="${evaluation.unitNumber}"]`)
      ) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open, onClose, evaluation.unitNumber]);

  const vars = {
    "--eval-color": evaluation.color,
    "--eval-color-dark": evaluation.colorDark,
    "--eval-x": `${evaluation.xPercent}%`,
  } as CSSProperties;

  const openCardOnRight = evaluation.side === "left";
  const isAnimated = evaluation.media.kind === "video";

  const label = es
    ? `Evaluación de la sección ${evaluation.unitNumber}: ${evaluation.title}`
    : `Section ${evaluation.unitNumber} evaluation: ${evaluation.title}`;

  return (
    <>
      <div
        className={styles.evalAnchor}
        style={{ left: `${evaluation.xPercent}%`, top: evaluation.yPx }}
      >
        <button
          type="button"
          data-eval-unit={evaluation.unitNumber}
          aria-label={label}
          aria-expanded={open}
          onClick={onToggle}
          style={vars}
          className={`${styles.evalButton} ${
            isAnimated ? styles.evalButtonAnimated : ""
          }`}
        >
          <EvaluationVisual
            media={evaluation.media}
            alt={label}
            className={styles.evalImage}
          />
          <span className={styles.evalTag}>
            <span className={styles.evalTagDot} aria-hidden="true" />
            {es ? "Evaluación" : "Evaluation"}
          </span>
        </button>
      </div>

      {open && (
        <div
          ref={cardRef}
          role="group"
          aria-label={label}
          style={{ ...vars, top: evaluation.yPx }}
          className={`${styles.evalCard} ${
            openCardOnRight ? styles.evalCardRight : styles.evalCardLeft
          }`}
        >
          <span className={styles.evalCardEyebrow}>
            {es
              ? `Evaluación · Sección ${evaluation.unitNumber}`
              : `Evaluation · Section ${evaluation.unitNumber}`}
          </span>
          <strong className={styles.evalCardTitle}>{evaluation.title}</strong>
          <p className={styles.evalCardCopy}>
            {es
              ? "Pon a prueba lo aprendido en esta sección."
              : "Test what you learned in this section."}
          </p>
          <Link
            href={`/path/evaluation/${evaluation.unitNumber}?level=${encodeURIComponent(level)}`}
            className={styles.evalCardAction}
          >
            {es ? "Abrir evaluación" : "Open evaluation"}
          </Link>
        </div>
      )}
    </>
  );
}
