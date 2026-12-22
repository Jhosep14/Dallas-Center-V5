"use client";

import { ArrowDown, ArrowUp } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import type { ProgressionLevel } from "@/graphql/types";
import { useResource } from "@/graphql/useResource";
import { AccountPending } from "./components/AccessGate";
import { useAccount } from "./components/AccountProvider";
import { SiteFooter } from "./modules/SiteFooter";
import { ActivityCard } from "./path/components/ActivityCard";
import { LevelStrip } from "./path/components/LevelStrip";
import { PathBear } from "./path/components/PathBear";
import { PathSidebar } from "./path/components/PathSidebar";
import { SectionEvaluation } from "./path/components/SectionEvaluation";
import { SketchCube } from "./path/components/SketchCube";
import {
  buildPath,
  PATH_SECTION_GAP_Y,
  PATH_STEP_Y,
  type PathNode,
} from "./path/data/path-nodes";
import type { PathData, PathUnitData } from "./path/data/path-types";
import styles from "./style/path.module.css";

function buildConnectors(nodes: PathNode[]) {
  const tension = 0.22;
  return nodes.slice(0, -1).map((from, i) => {
    const before = nodes[Math.max(0, i - 1)];
    const to = nodes[i + 1];
    const after = nodes[Math.min(nodes.length - 1, i + 2)];
    const x1 = from.xPercent + (to.xPercent - before.xPercent) * tension;
    const y1 = from.yPx + (to.yPx - before.yPx) * tension;
    const x2 = to.xPercent - (after.xPercent - from.xPercent) * tension;
    const y2 = to.yPx - (after.yPx - from.yPx) * tension;
    return {
      id: from.id,
      color: to.color,
      d: `M ${from.xPercent} ${from.yPx} C ${x1} ${y1}, ${x2} ${y2}, ${to.xPercent} ${to.yPx}`,
    };
  });
}

function currentIndex(nodes: PathNode[]) {
  const open = nodes.findIndex(({ state }) => state === "open");
  if (open >= 0) return open;
  return nodes[0].state === "done" ? nodes.length - 1 : 0;
}

function PathTrail({
  level,
  units,
}: {
  level: ProgressionLevel;
  units: PathUnitData[];
}) {
  const { locale, session, openAuth } = useAccount();
  const es = locale === "es";
  const { sections, nodes, height } = useMemo(() => buildPath(units), [units]);
  const connectors = useMemo(() => buildConnectors(nodes), [nodes]);
  const frontierIndex = useMemo(() => currentIndex(nodes), [nodes]);
  const frontierNode = nodes[frontierIndex];

  const [activeIndex, setActiveIndex] = useState(() => frontierIndex);
  const [cardIndex, setCardIndex] = useState<number | null>(null);
  const [openEvalUnit, setOpenEvalUnit] = useState<number | null>(null);
  const [visibleSection, setVisibleSection] = useState(0);
  const [justCompletedId, setJustCompletedId] = useState<string | null>(null);
  const [jumpDirection, setJumpDirection] = useState<"up" | "down" | null>(
    null,
  );
  const [hopTick, setHopTick] = useState(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeCard = useCallback(() => setCardIndex(null), []);
  const closeEval = useCallback(() => setOpenEvalUnit(null), []);
  const section = sections[visibleSection];

  useEffect(() => {
    const completedId = window.sessionStorage.getItem(
      "dallas-path:just-completed",
    );
    if (!completedId) return;
    window.sessionStorage.removeItem("dallas-path:just-completed");
    setJustCompletedId(completedId);
  }, []);

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const stage = stageRef.current;
      if (!stage) return;
      const stageTop = stage.getBoundingClientRect().top;
      const probeY = 210 - stageTop;
      const offset = (PATH_STEP_Y + PATH_SECTION_GAP_Y) * 0.52;
      const matched = sections.findLastIndex(
        ({ startY }) => probeY >= startY - offset,
      );
      setVisibleSection(Math.max(0, matched));

      const currentViewportY = stageTop + frontierNode.yPx;
      if (currentViewportY < 130) {
        setJumpDirection("up");
      } else if (currentViewportY > window.innerHeight - 90) {
        setJumpDirection("down");
      } else {
        setJumpDirection(null);
      }
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [sections, frontierNode]);

  const reveal = useCallback(
    (node: PathNode, behavior: ScrollBehavior, force = false) => {
      const stage = stageRef.current;
      if (!stage) return;
      const viewportY = stage.getBoundingClientRect().top + node.yPx;
      if (!force && viewportY >= 165 && viewportY <= window.innerHeight - 240)
        return;
      window.scrollBy({ top: viewportY - window.innerHeight * 0.42, behavior });
    },
    [],
  );

  useEffect(() => {
    reveal(frontierNode, "instant");
  }, [frontierNode, reveal]);

  function moveTo(index: number) {
    const node = nodes[index];
    if (!node || node.state === "locked") return;
    if (index !== activeIndex) setHopTick((tick) => tick + 1);
    setActiveIndex(index);
    reveal(node, "smooth");
  }

  function selectCube(node: PathNode) {
    const index = node.number - 1;
    setOpenEvalUnit(null);
    moveTo(index);
    setCardIndex(index);
  }

  function toggleEvaluation(unitNumber: number) {
    setCardIndex(null);
    setOpenEvalUnit((current) => (current === unitNumber ? null : unitNumber));
  }

  function jumpToCurrent() {
    closeCard();
    closeEval();
    if (activeIndex !== frontierIndex) {
      setActiveIndex(frontierIndex);
      setHopTick((tick) => tick + 1);
    }
    reveal(frontierNode, "smooth", true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[
      event.key
    ];
    if (!step) return;
    event.preventDefault();
    closeCard();
    moveTo(activeIndex + step);
  }

  return (
    <div onKeyDown={handleKeyDown}>
      <div className={styles.sectionHeaderWrap}>
        <div
          className={styles.sectionHeaderCard}
          style={
            {
              "--sec-color": section.color,
              "--sec-color-dark": section.colorDark,
            } as CSSProperties
          }
        >
          <span className={styles.sectionEyebrow}>
            {es ? "Sección" : "Section"} {section.number}
          </span>
          <h1 className={styles.sectionTitle}>{section.title}</h1>
        </div>
      </div>

      <div ref={stageRef} className={styles.trailStage} style={{ height }}>
        <svg
          className={styles.connectorSvg}
          viewBox={`0 0 100 ${height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {connectors.map(({ id, d, color }) => (
            <path
              key={id}
              d={d}
              stroke={color}
              vectorEffect="non-scaling-stroke"
              className={styles.connectorLine}
            />
          ))}
        </svg>

        {sections.slice(1).map(({ number, title, color, startY }) => (
          <div
            key={number}
            className={styles.sectionDivider}
            style={{ top: startY - 116, "--sec-color": color } as CSSProperties}
          >
            <span className={styles.sectionDividerLine} aria-hidden="true" />
            <span className={styles.sectionDividerLabel}>
              <span className={styles.sectionDividerDot} aria-hidden="true" />
              {es ? "Sección" : "Section"} {number} · {title}
            </span>
            <span className={styles.sectionDividerLine} aria-hidden="true" />
          </div>
        ))}

        {sections.map(({ evaluation }) => (
          <SectionEvaluation
            key={`eval-${evaluation.unitNumber}`}
            evaluation={evaluation}
            level={level}
            open={openEvalUnit === evaluation.unitNumber}
            es={es}
            onToggle={() => toggleEvaluation(evaluation.unitNumber)}
            onClose={closeEval}
          />
        ))}

        {nodes.map((node, index) => (
          <SketchCube
            key={node.id}
            node={node}
            active={index === activeIndex}
            justCompleted={node.id === justCompletedId}
            locale={locale}
            onSelect={selectCube}
          />
        ))}

        <PathBear node={nodes[activeIndex]} hopTick={hopTick} locale={locale} />

        {cardIndex !== null && (
          <ActivityCard
            key={cardIndex}
            node={nodes[cardIndex]}
            es={es}
            userId={session?.id}
            onSignIn={session ? undefined : openAuth}
            onClose={closeCard}
          />
        )}
      </div>

      <button
        type="button"
        onClick={jumpToCurrent}
        aria-label={es ? "Volver al nivel actual" : "Jump to current step"}
        title={es ? "Volver al nivel actual" : "Jump to current step"}
        tabIndex={jumpDirection ? 0 : -1}
        aria-hidden={!jumpDirection}
        style={{ "--jump-color": frontierNode.color } as CSSProperties}
        className={`${styles.jumpCurrentBtn} ${
          jumpDirection ? styles.jumpCurrentVisible : ""
        }`}
      >
        {jumpDirection === "down" ? (
          <ArrowDown size={22} strokeWidth={2.5} aria-hidden="true" />
        ) : (
          <ArrowUp size={22} strokeWidth={2.5} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

function PathExplorer() {
  const { locale } = useAccount();
  const es = locale === "es";
  const [level, setLevel] = useState<ProgressionLevel | null>(null);
  const { data, error, refresh } = useResource<PathData | null>(
    level ? `/api/path?level=${encodeURIComponent(level)}` : "/api/path",
    null,
  );

  const handleSelectLevel = useCallback((next: ProgressionLevel) => {
    setLevel(next);
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  if (error)
    return (
      <div className={styles.notice} role="alert">
        <p>
          {es ? "No se pudo cargar el camino." : "The path could not load."}
        </p>
        <button
          type="button"
          className="font-bold underline"
          onClick={() => void refresh()}
        >
          {es ? "Reintentar" : "Try again"}
        </button>
      </div>
    );
  if (!data)
    return (
      <p className={styles.notice} role="status">
        {es ? "Cargando…" : "Loading…"}
      </p>
    );
  return (
    <>
      <LevelStrip
        placement="start"
        levels={data.levels}
        active={data.level}
        es={es}
        onSelect={handleSelectLevel}
      />
      {data.units.length ? (
        <>
          <PathTrail key={data.level} level={data.level} units={data.units} />
          <LevelStrip
            placement="end"
            levels={data.levels}
            active={data.level}
            es={es}
            onSelect={handleSelectLevel}
          />
        </>
      ) : (
        <p className={styles.notice}>
          {es
            ? `El camino ${data.level} está en preparación.`
            : `The ${data.level} path is coming soon.`}
        </p>
      )}
    </>
  );
}

export default function PathPage() {
  const { ready, session, locale } = useAccount();
  const es = locale === "es";
  return (
    <>
      <div className={styles.pathLayout}>
        <PathSidebar />

        <main
          className={styles.pathMain}
          aria-label={es ? "Camino de aprendizaje" : "Learning path"}
        >
          {ready ? (
            <PathExplorer key={session?.id ?? "guest"} />
          ) : (
            <AccountPending>
              <p className={styles.notice}>…</p>
            </AccountPending>
          )}
        </main>

        <aside
          className={styles.rightRail}
          aria-label={es ? "Panel lateral derecho" : "Right sidebar panels"}
        >
          <section className={styles.rightSlot} data-path-rail="top" />
          <section className={styles.rightSlot} data-path-rail="bottom" />
        </aside>
      </div>
      <SiteFooter />
    </>
  );
}
