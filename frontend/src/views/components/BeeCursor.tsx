"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import styles from "./bee-cursor.module.css";

const subscribe = () => () => {};
const clientSnapshot = () => true;
const serverSnapshot = () => false;
const TRAIL_LENGTH = 28;
const TRAIL_LIFETIME = 850;

/** Keep the native cursor usable while a bee flies just above its tip. */
export function BeeCursor({ boundaryId }: { boundaryId: string }) {
  const mounted = useSyncExternalStore(
    subscribe,
    clientSnapshot,
    serverSnapshot,
  );
  const overlayRef = useRef<HTMLDivElement>(null);
  const beeRef = useRef<HTMLDivElement>(null);
  const trailRefs = useRef<(SVGPathElement | null)[]>([]);

  useEffect(() => {
    if (!mounted) return;
    const bee = beeRef.current;
    if (!bee) return;
    const boundary = document.getElementById(boundaryId);
    if (!boundary) return;
    const beeOffset =
      parseFloat(
        getComputedStyle(boundary).getPropertyValue("--bee-offset-y"),
      ) || 0;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lastX: number | null = null;
    let direction = 1;
    let points: { x: number; y: number; time: number }[] = [];

    const paintTrail = (now: number) => {
      frame = 0;
      points = reducedMotion.matches
        ? []
        : points.filter((point) => now - point.time < TRAIL_LIFETIME);
      trailRefs.current.forEach((path, index) => {
        if (!path) return;
        const start = points[index];
        const end = points[index + 1];
        if (!start || !end) {
          path.style.setProperty("--trail-progress", "0");
          return;
        }
        path.setAttribute("d", `M ${start.x} ${start.y} L ${end.x} ${end.y}`);
        path.style.setProperty(
          "--trail-progress",
          String(Math.max(0, 1 - (now - start.time) / TRAIL_LIFETIME)),
        );
      });
      if (points.length) frame = requestAnimationFrame(paintTrail);
    };
    const move = (event: PointerEvent) => {
      if (!event.isPrimary) return;
      const x = event.clientX;
      const y = event.clientY - beeOffset;
      if (overlayRef.current) {
        const bounds = boundary.getBoundingClientRect();
        overlayRef.current.style.setProperty(
          "--clip-top",
          `${Math.max(0, bounds.top)}px`,
        );
        overlayRef.current.style.setProperty(
          "--clip-right",
          `${Math.max(0, window.innerWidth - bounds.right)}px`,
        );
        overlayRef.current.style.setProperty(
          "--clip-bottom",
          `${Math.max(0, window.innerHeight - bounds.bottom)}px`,
        );
        overlayRef.current.style.setProperty(
          "--clip-left",
          `${Math.max(0, bounds.left)}px`,
        );
      }
      if (lastX !== null && Math.abs(x - lastX) > 2)
        direction = x > lastX ? 1 : -1;
      lastX = x;
      bee.dataset.visible = "true";
      bee.style.setProperty("--pointer-x", `${x}px`);
      bee.style.setProperty("--pointer-y", `${y}px`);
      bee.style.setProperty("--bee-direction", String(direction));
      const previous = points.at(-1);
      if (
        !reducedMotion.matches &&
        (!previous || Math.hypot(x - previous.x, y - previous.y) > 10)
      ) {
        points.push({ x, y, time: performance.now() });
        points = points.slice(-TRAIL_LENGTH - 1);
      }
      if (!frame) frame = requestAnimationFrame(paintTrail);
    };
    const hide = () => {
      delete bee.dataset.visible;
      lastX = null;
      points = [];
      cancelAnimationFrame(frame);
      frame = 0;
      trailRefs.current.forEach((path) =>
        path?.style.setProperty("--trail-progress", "0"),
      );
    };
    const release = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") hide();
    };
    const visibility = () => {
      if (document.hidden) hide();
    };
    boundary.addEventListener("pointermove", move, { passive: true });
    boundary.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointerup", release, { passive: true });
    window.addEventListener("pointercancel", hide);
    window.addEventListener("blur", hide);
    boundary.addEventListener("pointerleave", hide);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("scroll", hide, { passive: true, capture: true });
    window.addEventListener("resize", hide);
    return () => {
      hide();
      boundary.removeEventListener("pointermove", move);
      boundary.removeEventListener("pointerdown", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", hide);
      window.removeEventListener("blur", hide);
      boundary.removeEventListener("pointerleave", hide);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [mounted, boundaryId]);

  if (!mounted) return null;
  return createPortal(
    <div ref={overlayRef} className={styles.overlay} aria-hidden="true">
      <svg className="absolute top-0 left-0 h-full w-full">
        {Array.from({ length: TRAIL_LENGTH }, (_, index) => (
          <path
            key={index}
            ref={(element) => {
              trailRefs.current[index] = element;
            }}
            className={styles.trailSegment}
          />
        ))}
      </svg>
      <div ref={beeRef} className={styles.bee}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/assets/bear/bee.webp" alt="" draggable="false" />
      </div>
    </div>,
    document.body,
  );
}
