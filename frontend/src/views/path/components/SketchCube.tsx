"use client";

import { Check, Lock } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import { paintHandDrawnCube } from "../brushes/cube-painter";
import type { PathNode } from "../data/path-nodes";
import styles from "./sketch-cube.module.css";

function subscribeTheme(callback: () => void) {
  const observer = new MutationObserver(callback);
  observer.observe(document.body, {
    attributes: true,
    attributeFilter: ["class"],
  });
  return () => observer.disconnect();
}

function getIsDark(): boolean {
  return document.body.classList.contains("dark");
}

/** Minimalist hand-drawn star sparks & paint flecks played briefly on completion. */
function CompletionSparkles() {
  return (
    <svg
      viewBox="0 0 160 160"
      className={styles.sparkleBurst}
      aria-hidden="true"
    >
      <circle cx="80" cy="80" r="46" className={styles.sparkleRing} />

      <g className={`${styles.sparkItem} ${styles.spark1}`}>
        <path
          d="M 28 34 C 29 39, 31 41, 36 42 C 31 43, 29 45, 28 50 C 27 45, 25 43, 20 42 C 25 41, 27 39, 28 34 Z"
          className={styles.sparkAccent}
        />
      </g>
      <g className={`${styles.sparkItem} ${styles.spark2}`}>
        <path
          d="M 134 26 C 135 30, 137 32, 141 33 C 137 34, 135 36, 134 40 C 133 36, 131 34, 127 33 C 131 32, 133 30, 134 26 Z"
          className={styles.sparkLight}
        />
      </g>
      <g className={`${styles.sparkItem} ${styles.spark3}`}>
        <path
          d="M 142 96 C 143 100, 145 102, 149 103 C 145 104, 143 106, 142 110 C 141 106, 139 104, 135 103 C 139 102, 141 100, 142 96 Z"
          className={styles.sparkAccent}
        />
      </g>
      <g className={`${styles.sparkItem} ${styles.spark4}`}>
        <path
          d="M 22 108 C 23 111, 25 113, 28 114 C 25 115, 23 117, 22 120 C 21 117, 19 115, 16 114 C 19 113, 21 111, 22 108 Z"
          className={styles.sparkLight}
        />
      </g>

      <circle
        cx="52"
        cy="18"
        r="2.6"
        className={`${styles.sparkDot} ${styles.spark5}`}
      />
      <circle
        cx="116"
        cy="132"
        r="2.4"
        className={`${styles.sparkDot} ${styles.spark6}`}
      />
    </svg>
  );
}

interface SketchCubeProps {
  node: PathNode;
  active: boolean;
  /** True right after returning from completing this activity on /path/[activityId]. */
  justCompleted?: boolean;
  locale: "es" | "en";
  /** Optional debug overlay showing the cube's top-face floor polygon & bounds. */
  showFloorBounds?: boolean;
  onSelect: (node: PathNode) => void;
}

export function SketchCube({
  node,
  active,
  justCompleted = false,
  locale,
  showFloorBounds = false,
  onSelect,
}: SketchCubeProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const prevStateRef = useRef(node.state);
  const [celebrating, setCelebrating] = useState(
    () => justCompleted && node.state === "done",
  );
  const dark = useSyncExternalStore(subscribeTheme, getIsDark, () => false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    paintHandDrawnCube(canvas, { node, dark, showFloorBounds });
  }, [node, dark, showFloorBounds]);

  useEffect(() => {
    const transitionedToDone =
      prevStateRef.current !== "done" && node.state === "done";
    prevStateRef.current = node.state;

    if (transitionedToDone || (justCompleted && node.state === "done")) {
      setCelebrating(true);
    }
  }, [node.state, justCompleted]);

  useEffect(() => {
    if (!celebrating) return;
    const timer = window.setTimeout(() => setCelebrating(false), 1250);
    return () => window.clearTimeout(timer);
  }, [celebrating]);

  const es = locale === "es";
  const status = {
    done: es ? "completado" : "completed",
    open: es ? "disponible" : "available",
    locked: es ? "bloqueado" : "locked",
  }[node.state];
  const label = `${node.number}. ${node.activity.title}, ${status}`;

  const styleVars = {
    left: `${node.xPercent}%`,
    top: `${node.yPx}px`,
    "--cube-color": node.color,
  } as CSSProperties;

  return (
    <button
      type="button"
      data-path-node={node.number}
      data-state={node.state}
      aria-label={label}
      aria-pressed={active}
      onClick={() => onSelect(node)}
      style={styleVars}
      className={`${styles.nodeButton} ${active ? styles.nodeActive : ""} ${
        celebrating ? styles.nodeCelebrating : ""
      }`}
    >
      <canvas
        ref={canvasRef}
        className={styles.cubeCanvas}
        aria-hidden="true"
      />

      {celebrating && <CompletionSparkles />}

      {node.isMilestone && (
        <span className={styles.milestoneDot} aria-hidden="true" />
      )}
      <span className={styles.stepBadge} aria-hidden="true">
        {node.state === "locked" ? (
          <Lock size={11} strokeWidth={2.6} />
        ) : node.state === "done" ? (
          <Check size={13} strokeWidth={3} />
        ) : (
          <Check size={13} strokeWidth={2.4} />
        )}
      </span>
    </button>
  );
}
