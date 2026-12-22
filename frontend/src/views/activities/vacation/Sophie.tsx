import { useEffect, useRef } from "react";
import type { Dialogue } from "../dialogue";
import styles from "./vacation.module.css";

export function Sophie({ audio }: { audio: Dialogue }) {
  const lips = useRef<SVGGElement>(null);
  const eyelids = useRef<SVGGElement>(null);
  useEffect(() => {
    let frame = 0,
      openness = 0,
      nextBlink = performance.now() + 3200;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    function tick(now: number) {
      const level = audio.volume();
      openness += (level - openness) * (level > openness ? 0.7 : 0.38);
      const mouth = lips.current;
      if (mouth) {
        mouth.style.opacity = String(Math.min(1, openness * 12));
        mouth.setAttribute(
          "transform",
          `translate(578 681) rotate(-2) scale(${0.86 + 0.14 * openness} ${0.06 + 0.94 * openness})`,
        );
      }
      if (eyelids.current) {
        const t = now - nextBlink;
        eyelids.current.style.opacity = String(
          reduce.matches ? 0 : Math.max(0, Math.min(1, t / 45, (180 - t) / 65)),
        );
        if (t > 180) nextBlink = now + 3200 + Math.random() * 3200;
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [audio]);

  return (
    <div className={styles.sitter} aria-hidden="true">
      <div className={styles.chair} />
      <div className={styles.portrait}>
        <img
          src="/assets/vacation/sophie.png"
          width={1122}
          height={1402}
          draggable={false}
          alt=""
          fetchPriority="high"
        />
        <svg viewBox="0 0 1122 1402">
          <defs>
            <linearGradient id="lid" x2="0" y2="1">
              <stop stopColor="#e7a186" />
              <stop offset=".68" stopColor="#ffceb6" />
              <stop offset="1" stopColor="#ffcfb8" />
            </linearGradient>
          </defs>
          <g ref={eyelids} opacity="0">
            <path
              fill="url(#lid)"
              d="M381 520Q468 453 518 534L492 553Q422 568 381 520M614 534Q675 449 753 503Q726 558 624 541Z"
            />
            <path
              stroke="#421e1b"
              strokeWidth="7"
              fill="none"
              strokeLinecap="round"
              d="M389 520 Q439 560 509 529 M626 524 Q700 552 744 508"
            />
          </g>
          <g ref={lips} opacity="0">
            <path fill="#9d493e" d="M-56 -1 Q-6 -12 54 -2 Q6 85 -56 -1" />
            <path fill="#622331" d="M-50 0 Q0 -8 50 0 Q3 71 -50 0" />
            <path fill="#de7775" d="M-27 20Q-4 6 29 20Q1 49 -27 20" />
            <path fill="#fff4ec" d="M-44 -1 Q0 -7 44 -1 L37 6 Q0 10 -37 6Z" />
            <path
              stroke="#481a20"
              strokeWidth="3"
              fill="none"
              d="M-54 -1Q0 -10 54 -1"
            />
          </g>
        </svg>
      </div>
    </div>
  );
}
