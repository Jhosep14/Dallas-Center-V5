"use client";

import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { PathNode } from "../data/path-nodes";
import {
  CUBE_DISPLAY_DESKTOP,
  CUBE_DISPLAY_MOBILE,
  createDropLandingState,
  createRestingFloorState,
  getFloorCenterOffsetPx,
  stepLandingPhysics,
  type FloorLandingState,
} from "../physics/cube-floor";
import styles from "./path-bear.module.css";

/** Exact pixel metrics of /assets/path/temp-bear.png (1480x2000, paws end at y=1769). */
const BEAR_ASPECT = 2000 / 1480;
const BEAR_BOTTOM_TRANSPARENT_RATIO = 230 / 2000;
const BEAR_WIDTH_DESKTOP = 78;
const BEAR_WIDTH_MOBILE = 66;

function subscribeMobile(callback: () => void) {
  const mql = window.matchMedia("(max-width: 640px)");
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getIsMobile(): boolean {
  return window.matchMedia("(max-width: 640px)").matches;
}

interface PathBearProps {
  node: PathNode;
  hopTick: number;
  locale: "es" | "en";
}

/**
 * Temporary bear character standing still at the exact geometric center (x, y)
 * of the active cube's top-face floor. When switching cubes, light gravity and
 * floor-contact physics settle the bear cleanly onto the new floor and stop at rest.
 */
export function PathBear({ node, hopTick, locale }: PathBearProps) {
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    getIsMobile,
    () => false,
  );
  const [physics, setPhysics] = useState<FloorLandingState>(
    createRestingFloorState,
  );

  useEffect(() => {
    if (hopTick === 0) return;

    const prefersReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (prefersReduced) {
      setPhysics(createRestingFloorState());
      return;
    }

    let current = createDropLandingState();
    setPhysics(current);

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTime) / 1000;
      lastTime = now;
      current = stepLandingPhysics(current, dt);
      setPhysics(current);
      if (!current.settled) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [hopTick]);

  const cubeSize = isMobile ? CUBE_DISPLAY_MOBILE : CUBE_DISPLAY_DESKTOP;
  const bearWidth = isMobile ? BEAR_WIDTH_MOBILE : BEAR_WIDTH_DESKTOP;
  const bearHeight = bearWidth * BEAR_ASPECT;
  const bottomTrimPx = bearHeight * BEAR_BOTTOM_TRANSPARENT_RATIO;
  const floorOffset = getFloorCenterOffsetPx(node.number - 1, cubeSize);

  // Anchor bottom-center directly at the exact geometric center of the top face.
  const anchorStyle: CSSProperties = {
    left: `calc(${node.xPercent}% + ${floorOffset.x.toFixed(1)}px)`,
    top: `${(node.yPx + floorOffset.y).toFixed(1)}px`,
  };

  // Shadow stays centered flat on the floor plane and softens while airborne.
  const airborneRatio = Math.min(1, Math.abs(physics.yOffset) / 40);
  const shadowStyle: CSSProperties = {
    transform: `translateX(-50%) scale(${(1 - airborneRatio * 0.28).toFixed(3)})`,
    opacity: Number((1 - airborneRatio * 0.42).toFixed(3)),
  };

  const spriteStyle: CSSProperties = {
    transform: `translateY(${physics.yOffset.toFixed(2)}px) scale(${physics.scaleX.toFixed(3)}, ${physics.scaleY.toFixed(3)})`,
  };

  // Compensate exact transparent padding under paws so feet sit flush on the floor center.
  const imageStyle: CSSProperties = {
    marginBottom: `${(-bottomTrimPx).toFixed(1)}px`,
  };

  return (
    <div
      className={styles.bearAnchor}
      style={anchorStyle}
      aria-live="polite"
      aria-label={
        locale === "es"
          ? `Oso parado en el cubo ${node.number}`
          : `Bear standing on cube ${node.number}`
      }
    >
      <div className={styles.bearInner}>
        <div className={styles.bearSprite} style={spriteStyle}>
          <img
            src="/assets/path/temp-bear.png"
            alt={
              locale === "es"
                ? "Oso explorador en el camino"
                : "Explorer bear on the path"
            }
            width={BEAR_WIDTH_DESKTOP}
            height={Math.round(BEAR_WIDTH_DESKTOP * BEAR_ASPECT)}
            style={imageStyle}
            className={styles.bearImage}
            draggable={false}
          />
        </div>
        <span
          className={styles.bearShadow}
          style={shadowStyle}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
