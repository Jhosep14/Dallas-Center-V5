"use client";

import { ArrowLeft, Check, Heart, RotateCcw, Star, X } from "lucide-react";
import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { shuffle } from "@/views/games/shared/randomize";
import { createScene, growth } from "./doll-scene";
import styles from "./hidden-words.module.css";

export type Picture = { id: string; english: string; src: string; alt: string };
type BoardProps = {
  level: string;
  loadRounds: (signal: AbortSignal) => Promise<Picture[][]>;
  onFinish?: (matches: number) => void;
};
type Assets = { rounds: Picture[][]; atlas: HTMLImageElement };
type Phase = "choose" | "miss" | "check" | "fly" | "nest" | "won" | "lost";
const artwork = "/assets/hidden-vocabulary/collection.png";

async function preload(src: string) {
  const image = new Image();
  // Approved provider photos are also uploaded as WebGL textures.
  image.crossOrigin = "anonymous";
  image.src = src;
  await image.decode();
  return image;
}

async function load(
  signal: AbortSignal,
  loadRounds: BoardProps["loadRounds"],
): Promise<Assets> {
  const [rounds, atlas] = await Promise.all([
    loadRounds(signal),
    preload(artwork),
  ]);
  if (rounds?.length !== 4 || rounds.some((round, i) => round.length !== i + 3))
    throw new Error("Missing Hidden Words rounds");
  const sources = new Set(rounds.flat().map((p) => p.src));
  await Promise.all(Array.from(sources, preload));
  return { rounds, atlas };
}

export function HiddenWordsBoard({ level, loadRounds, onFinish }: BoardProps) {
  const es = useAccount().locale === "es";
  const [assets, setAssets] = useState<Assets>();
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal, loadRounds)
      .then((result) => {
        if (!controller.signal.aborted) setAssets(result);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [request, loadRounds]);
  return (
    <main className={styles.game}>
      {assets ? (
        <Game
          key={attempt}
          {...assets}
          es={es}
          level={level}
          onFinish={onFinish}
          replay={() => setAttempt((n) => n + 1)}
        />
      ) : (
        <div className={styles.message} role="status">
          {failed ? (
            <>
              <p>
                {es
                  ? "No se pudieron cargar las imágenes."
                  : "The pictures could not be loaded."}
              </p>
              <button
                className={styles.primary}
                onClick={() => {
                  setFailed(false);
                  setRequest((n) => n + 1);
                }}
              >
                {es ? "Reintentar" : "Try again"}
              </button>
              {onFinish && (
                <Link href="/games">
                  {es ? "Volver a juegos" : "Back to games"}
                </Link>
              )}
            </>
          ) : es ? (
            "Preparando las imágenes…"
          ) : (
            "Loading pictures…"
          )}
        </div>
      )}
    </main>
  );
}

function Doll({ index }: { index: number }) {
  return (
    <span
      aria-hidden="true"
      className={styles.doll}
      style={{
        backgroundImage: `url(${artwork})`,
        backgroundPosition: `${((index * 500) / 1501) * 100}% 0`,
      }}
    />
  );
}

function Blossom() {
  return (
    <svg viewBox="0 0 48 48" fill="currentColor" aria-hidden="true">
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <path
          key={angle}
          transform={`rotate(${angle} 24 24)`}
          d="M24 19C17 15 15 6 24 1c9 5 7 14 0 18Z"
        />
      ))}
      <circle cx="24" cy="24" r="5" fill="#d99830" />
    </svg>
  );
}

type GameProps = Assets &
  Pick<BoardProps, "level" | "onFinish"> & { es: boolean; replay: () => void };
function Game({ rounds, atlas, es, replay, level, onFinish }: GameProps) {
  const [deck] = useState(() =>
    rounds.map((round) => ({
      targets: shuffle(round),
      pictures: shuffle(round),
    })),
  );
  const [stage, setStage] = useState(0);
  const [step, setStep] = useState(0);
  const [lives, setLives] = useState(3);
  const [phase, setPhase] = useState<Phase>("choose");
  const [nextLayout, setNextLayout] = useState(false);
  const layoutStage = nextLayout ? stage + 1 : stage;
  const [selected, setSelected] = useState(-1);
  const { targets, pictures } = deck[stage];
  const target = targets[step];
  const correct = phase === "check" || phase === "fly";
  const saved = step + Number(correct || phase === "nest" || phase === "won");
  const matches = rounds.slice(0, stage).flat().length + saved;
  const ended = phase === "won" || phase === "lost";
  useEffect(() => {
    if (ended) onFinish?.(matches);
  }, [ended, matches, onFinish]);
  const stageRef = useRef<HTMLDivElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ReturnType<typeof createScene>>(null);
  const dialog = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const view = createScene(canvas.current!, atlas);
    scene.current = view;
    return () => {
      view?.dispose();
      scene.current = null;
    };
  }, [atlas]);

  useEffect(() => {
    if (phase !== "choose") return;
    function onKey(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.metaKey ||
        e.altKey ||
        e.ctrlKey ||
        dialog.current?.open
      )
        return;
      if (/^[1-6]$/.test(e.key))
        choices.current?.querySelectorAll("button")[Number(e.key) - 1]?.click();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase]);

  useEffect(() => {
    if (phase !== "check" && phase !== "miss") return;
    const timer = window.setTimeout(
      () => {
        if (phase === "check") setPhase("fly");
        else setPhase(lives ? "choose" : "lost");
      },
      phase === "miss" ? 600 : 225,
    );
    return () => clearTimeout(timer);
  }, [phase, lives]);

  useLayoutEffect(() => {
    if (phase !== "fly" && phase !== "nest") return;
    function finish() {
      if (phase === "nest") {
        setNextLayout(false);
        setStage(stage + 1);
        setStep(0);
        setPhase("choose");
      } else if (step === targets.length - 1) {
        setPhase(stage === deck.length - 1 ? "won" : "nest");
      } else {
        setStep(step + 1);
        setPhase("choose");
      }
    }
    const view = scene.current;
    if (
      !view ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const timer = window.setTimeout(finish, 220);
      return () => clearTimeout(timer);
    }
    const anchor = stageRef.current!;
    const layer = canvas.current!;
    const tile =
      phase === "fly"
        ? choices.current!.querySelectorAll("button")[selected]
        : null;
    view.prepare(tile?.querySelector("img") ?? undefined);
    let rect: DOMRect,
      source: DOMRect | undefined,
      destination: DOMRect | undefined;
    function measure() {
      rect = anchor.getBoundingClientRect();
      source = tile?.getBoundingClientRect();
      destination = undefined;
      view!.resize(layer.clientWidth, layer.clientHeight);
    }
    measure();
    window.addEventListener("resize", measure);
    anchor.dataset.rendering = "true";
    layer.style.visibility = "visible";
    const duration = phase === "nest" ? 1650 : 1120;
    let frame = 0;
    const start = performance.now();
    let preparing = false;
    function tick(now: number) {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      // Lay out the next grid behind the shells once the old one has faded.
      // On phones the second row also moves the doll's landing position.
      if (phase === "nest" && !preparing && t >= 0.27) {
        preparing = true;
        setNextLayout(true);
      }
      if (preparing && t >= 0.75)
        destination ??= anchor.getBoundingClientRect();
      view!.draw(stage, t, rect, source, destination);
      if (t < 1) frame = requestAnimationFrame(tick);
      else finish();
    }
    tick(start);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      layer.style.visibility = "hidden";
      delete anchor.dataset.rendering;
    };
  }, [phase, stage, step, selected, targets.length, deck.length]);

  function choose(index: number) {
    if (phase !== "choose" || dialog.current?.open) return;
    setSelected(index);
    if (pictures[index].id === target.id) setPhase("check");
    else {
      setLives(lives - 1);
      setPhase("miss");
    }
  }

  return (
    <>
      <header className={styles.header} data-phase={phase}>
        <div className={styles.title}>
          <Blossom /> Hidden Words <span>{level}</span>
        </div>
        <ol className={styles.steps} aria-label={es ? "Etapas" : "Stages"}>
          {rounds.map((_, i) => (
            <li
              key={i}
              aria-current={i === stage ? "step" : undefined}
              data-complete={i < stage || phase === "won"}
              aria-label={`${es ? "Etapa" : "Stage"} ${i + 1}`}
            >
              <Doll index={i} />
            </li>
          ))}
        </ol>
        <div className={styles.stats}>
          <div
            className={styles.score}
            aria-label={`${matches * 100} ${es ? "puntos" : "points"}`}
          >
            <Star fill="#f6ba49" stroke="#a95e19" strokeWidth={1.6} />
            <span key={matches}>{matches * 100}</span>
          </div>
          <div
            className={styles.lives}
            aria-label={`${lives} ${es ? "vidas" : "lives"}`}
          >
            {[0, 1, 2].map((i) => (
              <Heart
                key={i}
                data-full={i < lives}
                fill="currentColor"
                strokeWidth={1.5}
              />
            ))}
          </div>
          {onFinish ? (
            <Link
              href="/games"
              className={styles.reset}
              aria-label={
                es
                  ? "Volver a la biblioteca de juegos"
                  : "Return to game library"
              }
            >
              <ArrowLeft />
            </Link>
          ) : (
            <button
              className={styles.reset}
              aria-label={es ? "Reiniciar" : "Restart"}
              disabled={phase !== "choose" && !ended}
              onClick={() => dialog.current?.showModal()}
            >
              <RotateCcw />
            </button>
          )}
        </div>
      </header>
      {ended ? (
        <section className={styles.results} role="status">
          <div className={styles.collection}>
            {rounds.map((_, i) => (
              <div
                key={i}
                style={{ height: `${55 + i * 15}%` }}
                data-locked={i > stage}
              >
                <Doll index={i} />
              </div>
            ))}
          </div>
          <h1>
            {phase === "won"
              ? es
                ? "¡Colección completa!"
                : "Collection complete!"
              : es
                ? "Sin vidas"
                : "Out of lives"}
          </h1>
          <p>
            {matches} / {rounds.flat().length} {es ? "aciertos" : "matches"} ·{" "}
            {matches * 100} {es ? "puntos" : "points"}
          </p>
          {onFinish ? (
            <Link className={styles.primary} href="/games">
              <ArrowLeft size={18} />
              {es ? "Volver a juegos" : "Back to games"}
            </Link>
          ) : (
            <button className={styles.primary} onClick={replay}>
              <RotateCcw size={18} />
              {es ? "Volver a jugar" : "Play again"}
            </button>
          )}
        </section>
      ) : (
        <section
          className={styles.board}
          data-phase={phase}
          data-count={deck[layoutStage].pictures.length}
        >
          <div className={styles.question}>
            <div className={styles.prompt}>
              <p>
                {es
                  ? "Elige la imagen correcta"
                  : "Choose the matching picture"}
              </p>
              <h1
                key={target.id}
                lang="en"
                aria-live="polite"
                style={{ "--letters": target.english.length } as CSSProperties}
              >
                {target.english}
              </h1>
            </div>
            <div className={styles.cards} ref={choices}>
              {pictures.map((picture, i) => {
                const done =
                  targets.slice(0, step).some((t) => t.id === picture.id) ||
                  (i === selected && (phase === "fly" || phase === "nest"));
                const checked = selected === i && phase === "check";
                const miss = selected === i && phase === "miss";
                return (
                  <button
                    key={picture.id}
                    disabled={done || phase !== "choose"}
                    className={styles.card}
                    data-done={done}
                    data-correct={checked}
                    data-miss={miss}
                    aria-label={`${i + 1}. ${picture.alt}`}
                    aria-keyshortcuts={String(i + 1)}
                    onClick={() => choose(i)}
                  >
                    <img
                      crossOrigin="anonymous"
                      src={picture.src}
                      alt=""
                      draggable={false}
                    />
                    {done ? (
                      <span className={styles.collected}>
                        <Blossom />
                      </span>
                    ) : checked || miss ? (
                      <span className={styles.mark}>
                        {miss ? <X /> : <Check />}
                      </span>
                    ) : (
                      <kbd>{i + 1}</kbd>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <div className={styles.figure}>
            <div
              className={styles.anchor}
              ref={stageRef}
              style={{ "--growth": growth(layoutStage) } as CSSProperties}
            >
              <Doll index={stage} />
            </div>
            <div
              className={styles.counter}
              aria-label={`${saved} / ${pictures.length}`}
            >
              {pictures.map((_, i) => (
                <span key={i} data-filled={i < saved}>
                  <Blossom />
                </span>
              ))}
            </div>
          </div>
          <div className="sr-only" role="status">
            {phase === "miss"
              ? es
                ? "Inténtalo de nuevo"
                : "Try again"
              : correct
                ? es
                  ? "¡Correcto!"
                  : "Correct!"
                : ""}
          </div>
        </section>
      )}
      <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
      {!onFinish && (
        <dialog
          ref={dialog}
          className={styles.dialog}
          aria-labelledby="restart-title"
        >
          <h2 id="restart-title">
            {es ? "¿Reiniciar la partida?" : "Restart the game?"}
          </h2>
          <form method="dialog">
            <button>{es ? "Cancelar" : "Cancel"}</button>
            <button type="button" className={styles.primary} onClick={replay}>
              {es ? "Reiniciar" : "Restart"}
            </button>
          </form>
        </dialog>
      )}
    </>
  );
}
