"use client";

import type { CSSProperties } from "react";
import { useEffect, useState } from "react";
import { cx } from "@/styles/cx";
import styles from "./card-flight.module.css";

export interface CardFlightProps {
  imageSrc: string;
  label: string;
  startRect: { left: number; top: number; width: number; height: number };
  targetRect: { left: number; top: number; width: number; height: number };
  onComplete?: () => void;
}

export function CardFlight({
  imageSrc,
  label,
  startRect,
  targetRect,
  onComplete,
}: Readonly<CardFlightProps>) {
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    // Trigger animation frame on mount
    const req = requestAnimationFrame(() => {
      setAnimating(true);
    });

    const timer = setTimeout(() => {
      onComplete?.();
    }, 950);

    return () => {
      cancelAnimationFrame(req);
      clearTimeout(timer);
    };
  }, [onComplete]);

  // Trajectory offsets
  const startX = startRect.left + startRect.width / 2;
  const startY = startRect.top + startRect.height / 2;
  const targetX = targetRect.left + targetRect.width / 2;
  const targetY = targetRect.top + targetRect.height * 0.45; // center of doll aperture

  const deltaX = targetX - startX;
  const deltaY = targetY - startY;

  return (
    <div
      className={cx(styles, "card-flight-layer", animating && "is-flying")}
      style={
        {
          "--flight-start-x": `${startX}px`,
          "--flight-start-y": `${startY}px`,
          "--flight-start-w": `${startRect.width}px`,
          "--flight-start-h": `${startRect.height}px`,
          "--flight-delta-x": `${deltaX}px`,
          "--flight-delta-y": `${deltaY}px`,
        } as CSSProperties
      }
      aria-hidden="true"
    >
      <div
        className={cx(styles, "card-flight-card")}
        style={{
          backgroundImage: imageSrc ? `url('${imageSrc}')` : undefined,
        }}
      >
        <span className={cx(styles, "card-flight-label")}>{label}</span>
        <div className={cx(styles, "card-flight-trail")} />
        <div className={cx(styles, "card-flight-glow")} />
      </div>
    </div>
  );
}
