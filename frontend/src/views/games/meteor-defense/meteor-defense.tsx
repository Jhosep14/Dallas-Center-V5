"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  useReducer,
  type CSSProperties,
} from "react";
import {
  ArrowLeft,
  CircleHelp,
  Flame,
  Heart,
  Keyboard,
  Maximize,
  Minimize,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
  Lightbulb,
  Crosshair,
  ChevronsRight,
  Rocket,
  ShieldAlert,
  Trophy,
} from "lucide-react";
import "@fontsource/barlow/latin-500.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/barlow-condensed/latin-600.css";
import "@fontsource/russo-one/latin-400.css";
import { Round, type Mode, type Word, multiplier } from "./game";
import { createScene } from "./scene";
import { GameAudio } from "./audio";
import s from "./meteor-defense.module.css";

type Panel = "help" | "pause" | "result" | null;
type Props = {
  waves: Word[][];
  mode: Mode;
  onMode: (mode: Mode) => void;
  onRestart: () => void;
  onExit?: () => void;
};

function Logo({ onExit }: Pick<Props, "onExit">) {
  return (
    <div className={s.brand}>
      {onExit && (
        <button
          aria-label="Volver a juegos"
          title="Volver a juegos"
          onClick={onExit}
        >
          <ArrowLeft />
        </button>
      )}
      <h1>
        <Image
          src="/assets/meteor-defense/logo.png"
          alt="S.O.S."
          width={160}
          height={90}
          loading="eager"
        />
      </h1>
      <em>A1</em>
    </div>
  );
}

function Results({ round }: { round: Round }) {
  return (
    <>
      <div className={s.resultScore}>
        {round.score.toLocaleString("es-PE")} <span>puntos</span>
      </div>
      <div className={s.stats}>
        <div>
          <b>{round.hits}</b>Aciertos
        </div>
        <div>
          <b>{round.accuracy}%</b>Precisión
        </div>
        <div>
          <b>{round.wpm}</b>Palabras/min
        </div>
        <div>
          <b>{round.best}</b>Mejor racha
        </div>
      </div>
      {round.missed.length > 0 && (
        <div className={s.review}>
          <h3>Palabras para repasar</h3>
          {round.missed.map((w) => (
            <p key={w.english}>
              <strong lang="en">{w.english}</strong>
              <span>{w.spanish}</span>
            </p>
          ))}
        </div>
      )}
    </>
  );
}

export default function MeteorDefense({
  waves,
  mode,
  onMode,
  onRestart,
  onExit,
}: Props) {
  const [round] = useState(
    () => new Round(waves, window.innerWidth < 650 ? 3 : 4),
  );
  const [audio] = useState(() => new GameAudio());
  const [, refresh] = useReducer((n) => n + 1, 0);
  const [panel, setPanel] = useState<Panel>(null);
  const [full, setFull] = useState(false);
  const [graphicsError, setGraphicsError] = useState(false);
  const [hint, setHint] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fx = useRef<HTMLCanvasElement>(null);
  const labels = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const screen = useRef<HTMLElement>(null);
  const paused = useRef(false);
  function open(next: Panel) {
    paused.current = !!next;
    setPanel(next);
    if (!next) field.current?.focus({ preventScroll: true });
  }
  function focus() {
    audio.unlock();
    field.current?.focus({ preventScroll: true });
  }

  useEffect(() => {
    let scene: ReturnType<typeof createScene>;
    try {
      scene = createScene(canvas.current!, fx.current!, labels.current!, round);
    } catch (error) {
      console.error(error);
      setGraphicsError(true);
      return;
    }
    round.onChange = () => {
      if (round.phase === "finished") open("result");
      refresh();
    };
    round.onEvent = (event) => {
      scene.event(event);
      audio.play(event.cue);
      if (event.cue === "error") {
        field.current?.parentElement?.animate(
          [
            { transform: "translateX(-4px)", borderColor: "#ff5444" },
            { transform: "translateX(4px)", borderColor: "#ff5444" },
            { transform: "none" },
          ],
          { duration: 190 },
        );
      }
      if (event.cue === "fire" || event.cue === "impact") setHint(false);
    };
    let frame = 0,
      prev = performance.now();
    function animate(now: number) {
      const dt = Math.min(0.12, Math.max(0, (now - prev) / 1000));
      prev = now;
      if (!paused.current) {
        round.step(dt);
        scene.render(dt);
      }
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    function keydown(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || paused.current)
        return;
      if (e.key === "Escape" && !round.ending) {
        e.preventDefault();
        open("pause");
      } else if (e.key === "Backspace" || /^[a-z-]$/i.test(e.key)) {
        e.preventDefault();
        if (e.repeat && e.key !== "Backspace") return;
        focus();
        if (e.key === "Backspace") round.erase();
        else round.type(e.key);
      }
    }
    function visibility() {
      if (
        document.hidden &&
        round.phase === "playing" &&
        !round.ending &&
        !paused.current
      )
        open("pause");
    }
    function resize() {
      const vv = window.visualViewport;
      if (!screen.current || !vv) return;
      screen.current.style.height = vv.height + "px";
      screen.current.style.top = vv.offsetTop + "px";
    }
    function fullscreen() {
      setFull(!!document.fullscreenElement);
      resize();
    }
    fullscreen();
    if (matchMedia("(pointer:fine)").matches)
      field.current?.focus({ preventScroll: true });
    window.visualViewport?.addEventListener("resize", resize);
    window.visualViewport?.addEventListener("scroll", resize);
    window.addEventListener("keydown", keydown);
    document.addEventListener("visibilitychange", visibility);
    document.addEventListener("fullscreenchange", fullscreen);
    return () => {
      cancelAnimationFrame(frame);
      window.visualViewport?.removeEventListener("resize", resize);
      window.visualViewport?.removeEventListener("scroll", resize);
      window.removeEventListener("keydown", keydown);
      document.removeEventListener("visibilitychange", visibility);
      document.removeEventListener("fullscreenchange", fullscreen);
      audio.close();
      scene.destroy();
    };
  }, [round, audio]);

  useEffect(() => {
    const element = dialog.current;
    if (panel) element?.showModal();
    else {
      element?.close();
      if (matchMedia("(pointer:fine)").matches)
        field.current?.focus({ preventScroll: true });
    }
  }, [panel]);

  const english = mode === "en";
  const ready = round.phase === "ready";
  const locked = round.locked;
  const hintTarget = hint
    ? (locked ??
      round.targets
        .filter((t) => t.shot === null)
        .sort((a, b) => b.fall - a.fall)[0])
    : null;
  const help = panel === "help",
    result = panel === "result";
  const summary = result
    ? round.lives
      ? "¡Base a salvo!"
      : "Fin de la partida"
    : help
      ? "Cómo jugar"
      : "En pausa";
  const placeholder = english
    ? ready
      ? "Escribe una palabra para empezar"
      : "Escribe una palabra"
    : "Escribe la traducción en inglés";
  const pauseLabel = "Pausar partida";
  const soundLabel = audio.enabled ? "Silenciar" : "Activar sonido";
  const fullscreenLabel = full
    ? "Salir de pantalla completa"
    : "Pantalla completa";

  return (
    <main
      ref={screen}
      className={s.screen}
      style={{ "--lanes": round.lanes } as CSSProperties}
    >
      <div className={s.stage} onClick={focus}>
        <div className={s.shadow} />
        <canvas ref={canvas} aria-hidden="true" />
        <canvas ref={fx} aria-hidden="true" />
        <div ref={labels} className={s.labels}>
          {round.targets.map((t) => {
            const active = locked === t;
            const fired = t.shot !== null;
            const { english: answer, spanish } = t.word;
            const count = fired
              ? answer.length
              : active
                ? round.typed.length
                : 0;
            const clue = t === hintTarget;
            return (
              <div
                key={t.id}
                data-lane={t.lane}
                data-active={active}
                data-warning={t.warning && !fired}
                data-fired={fired}
                className={s.target}
              >
                {(active || fired) && <span className={s.reticle} />}
                <span
                  className={s.word}
                  lang={english || fired ? "en" : "es"}
                  style={
                    {
                      "--letters": Math.max(
                        ...(english || fired ? answer : spanish)
                          .split(" ")
                          .map((part) => part.length),
                      ),
                    } as CSSProperties
                  }
                >
                  {english || fired ? (
                    <>
                      <b>{answer.slice(0, count)}</b>
                      {answer.slice(count)}
                    </>
                  ) : (
                    spanish
                  )}
                </span>
                {!english && (active || clue) && (
                  <span className={s.translation} lang="en">
                    <b>{answer.slice(0, count)}</b>
                    {clue ? answer.slice(count, Math.max(1, count + 1)) : ""}
                    {"·".repeat(
                      Math.max(0, answer.length - count - (clue ? 1 : 0)),
                    )}
                  </span>
                )}
              </div>
            );
          })}
        </div>
        {round.waveDelay > 0 && (
          <div className={s.waveNotice}>Oleada {round.wave + 2}</div>
        )}
      </div>
      <header className={s.hud}>
        <Logo onExit={onExit} />
        <div className={s.meters}>
          <div>
            <span>Puntos</span>
            <strong className={s.score}>
              {String(round.score).padStart(6, "0")}
            </strong>
          </div>
          <div>
            <span>Oleada</span>
            <strong>
              {String(round.wave + 1).padStart(2, "0")}
              <small> / {String(waves.length).padStart(2, "0")}</small>
            </strong>
          </div>
          <div>
            <span>Racha</span>
            <strong>
              <Flame className={s.fire} fill="currentColor" />
              {round.streak}
              {multiplier(round.streak) > 1 && (
                <small> ×{multiplier(round.streak)}</small>
              )}
            </strong>
          </div>
          <div>
            <span>Vidas</span>
            <strong aria-label={round.lives + " vidas"} className={s.health}>
              {[1, 2, 3].map((v) => (
                <Heart
                  key={v}
                  fill="currentColor"
                  data-lost={v > round.lives}
                />
              ))}
            </strong>
          </div>
        </div>
        <div className={s.actions}>
          <button
            title={soundLabel}
            aria-label={soundLabel}
            onClick={() => {
              audio.enabled = !audio.enabled;
              audio.unlock();
              refresh();
            }}
          >
            {audio.enabled ? <Volume2 /> : <VolumeX />}
          </button>
          {document.fullscreenEnabled && (
            <button
              aria-label={fullscreenLabel}
              title={fullscreenLabel}
              onClick={() => {
                if (document.fullscreenElement) void document.exitFullscreen();
                else void document.documentElement.requestFullscreen();
              }}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
          <button
            aria-label={pauseLabel}
            title={pauseLabel + " (Esc)"}
            onClick={() => open("pause")}
          >
            <Pause fill="currentColor" />
          </button>
        </div>
      </header>
      <div className={s.dock} data-dev={process.env.NODE_ENV === "development"}>
        <div
          className={s.switcher}
          role="group"
          aria-label="Idioma de los meteoritos"
        >
          {(["en", "es"] as const).map((key) => (
            <button
              key={key}
              aria-pressed={key === mode}
              onClick={() => {
                onMode(key);
                setHint(false);
                if (matchMedia("(pointer:fine)").matches) focus();
              }}
            >
              {key === "en" ? "Inglés" : "Español"}
            </button>
          ))}
        </div>
        <div className={s.entry} data-lock={!!locked} onClick={focus}>
          {locked ? <Crosshair /> : <Keyboard />}
          <input
            ref={field}
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            aria-label="Escribe en inglés"
            lang="en"
            inputMode="text"
            enterKeyHint="go"
            value={round.typed}
            placeholder={placeholder}
            onChange={(e) => {
              if (paused.current) return;
              const next = e.target.value;
              audio.unlock();
              if (next.length < round.typed.length) round.erase();
              else
                for (const c of next.slice(round.typed.length)) round.type(c);
            }}
            onPaste={(e) => e.preventDefault()}
          />
          {!english ? (
            <button
              title="Mostrar una letra"
              aria-label="Mostrar una letra"
              onClick={() => {
                setHint(true);
                focus();
              }}
            >
              <Lightbulb />
            </button>
          ) : (
            <ChevronsRight />
          )}
        </div>
        <button
          className={s.help}
          aria-label="Cómo jugar"
          onClick={() => open("help")}
        >
          <CircleHelp />
          Cómo jugar
        </button>
      </div>
      {graphicsError && (
        <div className={s.loading}>
          Activa WebGL 2 en tu navegador para jugar.
          <button onClick={() => location.reload()}>Reintentar</button>
        </div>
      )}
      <dialog
        className={s.dialog}
        ref={dialog}
        aria-labelledby="meteor-heading"
        onCancel={(e) => {
          e.preventDefault();
          if (!result) open(null);
        }}
      >
        {!result && (
          <button
            aria-label="Cerrar"
            className={s.close}
            onClick={() => open(null)}
          >
            <X />
          </button>
        )}
        <h2 id="meteor-heading">
          {result ? (
            round.lives ? (
              <Trophy />
            ) : (
              <ShieldAlert />
            )
          ) : help ? (
            <CircleHelp />
          ) : (
            <Pause fill="currentColor" />
          )}
          {summary}
        </h2>
        {result ? (
          <Results round={round} />
        ) : help ? (
          <div className={s.instructions}>
            <p>
              Destruye los meteoritos antes de que lleguen a la base. Tienes
              tres vidas y cinco oleadas.
            </p>
            <p>
              <b>Inglés</b> · Copia la palabra que ves. Si aparece{" "}
              <strong lang="en">book</strong>, escribe{" "}
              <strong lang="en">book</strong>.
            </p>
            <p>
              <b>Español</b> · Traduce la palabra al inglés. Si aparece{" "}
              <strong>libro</strong>, escribe <strong lang="en">book</strong>.
              La bombilla te da una pista.
            </p>
            <p>
              La primera letra fija el objetivo. El misil sale solo al completar
              la palabra. Usa retroceso para cambiar de objetivo.
            </p>
            <p>
              Cada tres aciertos seguidos aumenta el multiplicador, hasta ×5. Un
              error rompe la racha.
            </p>
            <small>Demo A1 · Traducciones pendientes de revisión.</small>
          </div>
        ) : (
          <p>
            Oleada {round.wave + 1} de {waves.length} · {round.hits} aciertos ·{" "}
            {round.score} puntos
          </p>
        )}
        <div className={s.dialogActions}>
          {!result && (
            <button onClick={() => open(null)}>
              {help ? <Rocket /> : <Play />}
              {ready ? "Volver al juego" : "Continuar"}
            </button>
          )}
          {!help &&
            (onExit ? (
              <button onClick={onExit}>
                <ArrowLeft />
                Volver a juegos
              </button>
            ) : (
              <button onClick={onRestart}>
                <RotateCcw />
                {result ? "Jugar otra vez" : "Reiniciar"}
              </button>
            ))}
        </div>
      </dialog>
    </main>
  );
}
