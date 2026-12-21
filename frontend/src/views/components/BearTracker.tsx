"use client";

import { useEffect, useId, useRef } from "react";
import { BeeCursor } from "./BeeCursor";
import styles from "./bear-tracker.module.css";

type BearTrackerProps = {
  label?: string;
  beeBoundaryId: string;
};

// Coordinates use the artwork's original 1920 × 1080 canvas.
const EYES = [
  { x: 1018, y: 293, rx: 20, ry: 25, travelX: 7, travelY: 8 },
  { x: 1115, y: 308, rx: 23, ry: 28, travelX: 9, travelY: 10 },
];

/** A responsive bear whose gaze follows the pointer anywhere on the page. */
export function BearTracker({
  beeBoundaryId,
  label = "A honey-loving bear following your cursor. Use arrow keys to move its eyes.",
}: BearTrackerProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const pupils = useRef<(SVGGElement | null)[]>([]);
  const keyboardTarget = useRef<((x: number, y: number) => void) | null>(null);
  const clipId = useId().replace(/:/g, "");

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const boundary = document.getElementById(beeBoundaryId);
    const beeOffset = boundary
      ? parseFloat(
          getComputedStyle(boundary).getPropertyValue("--bee-offset-y"),
        ) || 0
      : 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let previousTime = 0;
    let pointer: { x: number; y: number } | null = null;
    const current = EYES.map(() => ({ x: 0, y: 0 }));
    const target = EYES.map(() => ({ x: 0, y: 0 }));

    const animate = (time: number) => {
      frame = 0;
      const elapsed = previousTime ? Math.min(time - previousTime, 64) : 16;
      previousTime = time;
      const ease = reducedMotion.matches ? 1 : 1 - Math.exp(-elapsed / 65);
      let moving = false;
      current.forEach((eye, index) => {
        eye.x += (target[index].x - eye.x) * ease;
        eye.y += (target[index].y - eye.y) * ease;
        const unsettled =
          Math.abs(target[index].x - eye.x) +
            Math.abs(target[index].y - eye.y) >
          0.01;
        if (!unsettled) Object.assign(eye, target[index]);
        pupils.current[index]?.style.setProperty("--eye-x", `${eye.x}px`);
        pupils.current[index]?.style.setProperty("--eye-y", `${eye.y}px`);
        moving ||= unsettled;
      });
      if (moving) frame = requestAnimationFrame(animate);
      else previousTime = 0;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(animate);
    };
    const aim = (x: number, y: number) => {
      EYES.forEach((eye, index) => {
        // A circular limit keeps the pupil inside the eye, even at diagonals.
        const dx = (x - eye.x) / 180;
        const dy = (y - eye.y) / 180;
        const distance = Math.max(1, Math.hypot(dx, dy));
        target[index] = {
          x: (dx / distance) * eye.travelX,
          y: (dy / distance) * eye.travelY,
        };
      });
      schedule();
    };
    const update = () => {
      if (!pointer) return;
      const bounds = svg.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      aim(
        ((pointer.x - bounds.left) / bounds.width) * 1920,
        ((pointer.y - beeOffset - bounds.top) / bounds.height) * 1080,
      );
    };
    const move = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      pointer = { x: event.clientX, y: event.clientY };
      update();
    };
    const reset = () => {
      pointer = null;
      target.forEach((eye) => {
        eye.x = 0;
        eye.y = 0;
      });
      schedule();
    };
    const release = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") reset();
    };
    const visibility = () => {
      if (document.hidden) reset();
    };
    keyboardTarget.current = aim;
    reset();
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointerup", release, { passive: true });
    window.addEventListener("pointercancel", reset);
    window.addEventListener("blur", reset);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, { passive: true, capture: true });
    document.documentElement.addEventListener("pointerleave", reset);
    document.addEventListener("visibilitychange", visibility);

    return () => {
      cancelAnimationFrame(frame);
      keyboardTarget.current = null;
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", reset);
      window.removeEventListener("blur", reset);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
      document.documentElement.removeEventListener("pointerleave", reset);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [beeBoundaryId]);

  return (
    <>
      <BeeCursor boundaryId={beeBoundaryId} />
      <svg
        ref={svgRef}
        className={styles.bear}
        viewBox="0 0 1920 1080"
        role="img"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(event) => {
          const positions: Record<string, [number, number]> = {
            ArrowLeft: [0, 300],
            ArrowRight: [1920, 300],
            ArrowUp: [1065, -780],
            ArrowDown: [1065, 1380],
            Home: [1065, 300],
          };
          const position = positions[event.key];
          if (position && keyboardTarget.current) {
            event.preventDefault();
            keyboardTarget.current(...position);
          }
        }}
      >
        <image
          href="/assets/bear/bear-base.webp"
          className="h-[1080px] w-[1920px]"
        />
        <defs>
          {EYES.map((eye, index) => (
            <clipPath id={`${clipId}-eye-${index}`} key={index}>
              <ellipse cx={eye.x} cy={eye.y} rx={eye.rx} ry={eye.ry} />
            </clipPath>
          ))}
        </defs>
        {EYES.map((eye, index) => (
          <g key={index} clipPath={`url(#${clipId}-eye-${index})`}>
            <g
              className="[transform:translate(var(--eye-x,0px),var(--eye-y,0px))]"
              ref={(element) => {
                pupils.current[index] = element;
              }}
            >
              <ellipse
                cx={eye.x}
                cy={eye.y + 1}
                className="fill-[#080909] [rx:12px] [ry:17px]"
              />
              <ellipse
                cx={eye.x - 5}
                cy={eye.y - 7}
                className="fill-white [rx:4px] [ry:4.5px]"
              />
            </g>
          </g>
        ))}
      </svg>
    </>
  );
}
