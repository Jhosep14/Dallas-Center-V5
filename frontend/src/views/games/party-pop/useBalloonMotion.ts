import { useCallback, useLayoutEffect, useRef, type RefObject } from "react";
import {
  advanceBalloons,
  findBalloonEntry,
  findBurstEntries,
  launchBalloon,
  launchBurst,
  type BalloonBody,
  type FieldBounds,
} from "./balloon-motion.mjs";
import { PAIRS_PER_SET, WORDS_PER_WAVE } from "./core.mjs";
import { nextReleaseSize, type Arrival } from "./engine.mjs";

type BalloonElements = RefObject<Record<string, HTMLButtonElement | null>>;

export function useBalloonMotion(
  fieldRef: RefObject<HTMLDivElement | null>,
  elements: BalloonElements,
  released: string[],
  matched: string[],
  arrivals: Arrival[],
  inRound: boolean,
  playing: boolean,
  motion: boolean,
) {
  const bodies = useRef(new Map<string, BalloonBody>());
  const boundsRef = useRef<FieldBounds | null>(null);
  const current = useRef<{ active: BalloonBody[]; order: number }>({
    active: [],
    order: 0,
  });

  useLayoutEffect(() => {
    const field = fieldRef.current;
    const positions = bodies.current;
    if (!inRound || !field) {
      positions.clear();
      boundsRef.current = null;
      current.current = { active: [], order: 0 };
      return;
    }

    const active = released.filter((id) => !matched.includes(id));
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const activeBodies: BalloonBody[] = [];
    current.current = { active: activeBodies, order: released.length };
    let frame = 0;
    let previousTime: number | undefined;

    function placeBalloons() {
      const bounds = boundsRef.current;
      if (!bounds) return;
      for (const [id, body] of positions) {
        const button = elements.current[id];
        if (button) {
          const x = body.x - bounds.balloonWidth / 2;
          const y = body.y - bounds.balloonHeight / 2;
          button.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0)`;
        }
      }
    }

    function measureAndPlace() {
      const sample = active.length ? elements.current[active[0]] : null;
      if (!field || !sample) return;
      const bounds = {
        width: field.clientWidth,
        height: field.clientHeight,
        balloonWidth: sample.offsetWidth,
        balloonHeight: sample.offsetHeight,
      };
      if (
        !bounds.width ||
        !bounds.height ||
        !bounds.balloonWidth ||
        !bounds.balloonHeight
      )
        return;

      const previous = boundsRef.current;
      const resized =
        previous &&
        (previous.width !== bounds.width ||
          previous.height !== bounds.height ||
          previous.balloonWidth !== bounds.balloonWidth ||
          previous.balloonHeight !== bounds.balloonHeight);
      if (resized) {
        const narrower =
          bounds.width / bounds.balloonWidth <
          previous.width / previous.balloonWidth;
        for (const body of positions.values()) {
          body.x *= bounds.width / previous.width;
          body.y *= bounds.height / previous.height;
          // Give balloons room to stagger if a wider cluster is squeezed together.
          if (narrower) body.y += 8 * Math.sin(body.phase);
        }
      }
      boundsRef.current = bounds;
      const firstArrival = released.length - arrivals.length;
      const burst =
        arrivals.length > 1 && active.some((id) => !positions.has(id))
          ? launchBurst(
              arrivals.map(({ x, y }) => ({
                x: x * bounds.width,
                y: y * bounds.height,
              })),
              bounds,
              firstArrival,
            )
          : null;
      activeBodies.length = 0;
      for (const id of active) {
        let body = positions.get(id);
        if (!body) {
          const order = released.indexOf(id);
          const arrival = arrivals[order - firstArrival];
          body =
            burst?.[order - firstArrival] ??
            launchBalloon(
              order,
              bounds,
              arrival ? arrival.x * bounds.width : undefined,
            );
          positions.set(id, body);
        }
        activeBodies.push(body);
      }
      // Reduced motion shows the occupied positions in one update per arrival or pop.
      if (playing && (!motion || media.matches))
        advanceBalloons(activeBodies, bounds, 1.8);
      else if (resized) advanceBalloons(activeBodies, bounds, 0.35);
      placeBalloons();
    }

    function animate(time: number) {
      const bounds = boundsRef.current;
      if (bounds && previousTime !== undefined && !document.hidden) {
        advanceBalloons(
          activeBodies,
          bounds,
          Math.min((time - previousTime) / 1000, 0.05),
        );
        placeBalloons();
      }
      previousTime = time;
      frame = requestAnimationFrame(animate);
    }

    function updateMotion() {
      cancelAnimationFrame(frame);
      previousTime = undefined;
      measureAndPlace();
      if (playing && motion && !media.matches && active.length) {
        frame = requestAnimationFrame(animate);
      }
    }

    updateMotion();
    const observer = new ResizeObserver(measureAndPlace);
    observer.observe(field);
    media.addEventListener("change", updateMotion);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      media.removeEventListener("change", updateMotion);
    };
  }, [
    fieldRef,
    elements,
    released,
    matched,
    arrivals,
    inRound,
    playing,
    motion,
  ]);

  return useCallback(() => {
    const bounds = boundsRef.current;
    if (!bounds) return undefined;
    const { active, order } = current.current;
    const count = nextReleaseSize(order);
    const finishingBurst =
      order >= WORDS_PER_WAVE && order % PAIRS_PER_SET !== 0;
    if (
      finishingBurst &&
      active.some((body) => !body.entered && body.age < 1.1)
    )
      return undefined;
    if (count > 1) {
      const entries = findBurstEntries(active, bounds, count);
      if (entries)
        return entries.map(({ x, y }) => ({
          x: x / bounds.width,
          y: y / bounds.height,
        }));
    }
    // Check every gap for a single balloon before declaring the field full.
    const x = findBalloonEntry(active, bounds, order);
    return x === null
      ? null
      : [
          {
            x: x / bounds.width,
            y: 1 + bounds.balloonHeight / (2 * bounds.height),
          },
        ];
  }, []);
}
