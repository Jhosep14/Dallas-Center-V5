"use client";

import Image from "next/image";
import {
  useEffect,
  useRef,
  useReducer,
  useState,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  CircleHelp,
  Flame,
  Lightbulb,
  Maximize,
  Minimize,
  MousePointerClick,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  Skull,
  Snowflake,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow/latin-700.css";
import "@fontsource/lilita-one/latin-400.css";
import "@fontsource/cinzel/latin-800.css";
import {
  Game,
  speedMultiplier,
  pattern,
  requests,
  type Group,
  type Prompt,
  type Power,
} from "./game";
import { createBoard } from "./board";
import { Sounds } from "./sound";
import s from "./word-blast.module.css";

type Dialog = "help" | "pause" | "result" | null;
const magic = {
  ice: {
    icon: Snowflake,
    name: "Congelar",
    text: "Detén la cadena durante 7 segundos.",
  },
  rewind: {
    icon: Rewind,
    name: "Retroceder",
    text: "Haz retroceder la cadena hasta cuatro posiciones.",
  },
  hint: {
    icon: Lightbulb,
    name: "Pista",
    text: "Ilumina un hueco para tu letra.",
  },
};

function Help() {
  return (
    <div className={s.rules}>
      <p>
        Lee cada color de izquierda a derecha o de arriba abajo. Empiezas con
        tres palabras. Después del primer disparo, entrarán más, canica a
        canica. Completa las 14 antes de que la cadena llegue a la calavera.
      </p>
      <p>
        Apunta al círculo vacío y dispara con un clic o un toque. Si tienes la{" "}
        <b>O</b>, puedes completar <b>BEDR_OM</b>. Si fallas, la canica rebota y
        la cadena avanza.
      </p>
      <p>
        Toca la siguiente letra para intercambiarla. También puedes usar{" "}
        <b>← →</b> para apuntar, <b>Enter</b> para disparar y la barra
        espaciadora para cambiar de letra.
      </p>
      {requests.map((power) => {
        const { icon: Icon, name, text } = magic[power];
        return (
          <p key={power}>
            <Icon />
            <b>{name}</b> · {text}
          </p>
        );
      })}
      <p>
        Algunas palabras tienen dos huecos. Los aciertos seguidos multiplican
        tus puntos hasta ×5.
      </p>
    </div>
  );
}

function Results({ game, sounds }: { game: Game; sounds: Sounds }) {
  const review = [...new Set([...game.review, ...game.completed])];
  return (
    <>
      <div className={s.stats}>
        <span>
          <b>{game.score}</b>Puntos
        </span>
        <span>
          <b>
            {game.completed.length}/{game.deck.length}
          </b>
          Palabras
        </span>
        <span>
          <b>{game.best}</b>Mejor racha
        </span>
        <span>
          <b>{game.errors}</b>Rebotes
        </span>
      </div>
      <h3>Repasa el vocabulario</h3>
      <div className={s.review}>
        {review.map((word) => (
          <button
            key={word.english}
            onClick={() => sounds.say(word.english)}
            aria-label={"Escuchar " + word.english}
            disabled={sounds.muted}
          >
            <Volume2 />
            <span lang="en">{word.english}</span>
            {game.review.has(word) && <small>Repasar</small>}
            <span>{word.spanish}</span>
          </button>
        ))}
      </div>
    </>
  );
}

export default function WordBlast({
  deck,
  onExit,
  exitLabel = "Volver a juegos",
  onFinish,
}: {
  deck: Prompt[];
  onExit?: () => void;
  exitLabel?: string;
  onFinish?: (won: boolean) => void;
}) {
  const finish = useRef(onFinish);
  useEffect(() => {
    finish.current = onFinish;
  }, [onFinish]);
  const [game, setGame] = useState(() => new Game(deck));
  const [sounds] = useState(() => new Sounds());
  const [panel, setPanel] = useState<Dialog>(null);
  const [aim, setAim] = useState<Group | null>(null);
  const [failed, setFailed] = useState(false);
  const [full, setFull] = useState(false);
  const [, refresh] = useReducer((i) => i + 1, 0);
  const stage = useRef<HTMLDivElement>(null);
  const board = useRef<ReturnType<typeof createBoard> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const paused = useRef(false);

  function show(next: Dialog) {
    paused.current = !!next;
    setPanel(next);
  }
  function reset() {
    setAim(null);
    setGame(new Game(deck));
    show(null);
  }
  function useMagic(power: Power) {
    sounds.unlock();
    game.use(power);
  }
  function swap() {
    sounds.unlock();
    game.swap();
  }
  function point(e: PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);
  useEffect(() => {
    let scene: ReturnType<typeof createBoard>;
    try {
      scene = createBoard(stage.current!, game, setAim);
      board.current = scene;
    } catch (error) {
      console.error(error);
      setFailed(true);
      return;
    }
    game.onChange = () => {
      if (game.finished) {
        show("result");
        finish.current?.(game.phase === "won");
      }
      refresh();
    };
    game.onCue = (cue, group) => {
      if (cue === "burst" && group) scene.burst(group);
      sounds.play(cue, group);
    };
    let frame = 0;
    let last = performance.now();
    function tick(now: number) {
      const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
      last = now;
      if (!paused.current) {
        game.step(dt);
        scene.render(dt);
      }
      frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    function keys(e: KeyboardEvent) {
      if (paused.current || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        show("pause");
        return;
      }
      if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        stage.current?.focus({ preventScroll: true });
        scene.cycle(["ArrowLeft", "ArrowUp"].includes(e.key) ? -1 : 1);
      } else if (!(e.target instanceof HTMLButtonElement)) {
        if (e.key === "Enter") {
          e.preventDefault();
          sounds.unlock();
          scene.fire();
        }
        if (e.code === "Space") {
          e.preventDefault();
          if (!e.repeat) swap();
        }
      }
    }
    function hidden() {
      if (document.hidden && !paused.current && game.phase === "running")
        show("pause");
    }
    function fullscreen() {
      setFull(!!document.fullscreenElement);
    }
    fullscreen();
    document.addEventListener("fullscreenchange", fullscreen);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("keydown", keys);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("keydown", keys);
      document.removeEventListener("visibilitychange", hidden);
      document.removeEventListener("fullscreenchange", fullscreen);
      scene.destroy();
      sounds.close();
      board.current = null;
    };
  }, [game, sounds]);

  const feedback = game.noticeTime > 0;
  const title =
    panel === "help"
      ? "Cómo jugar"
      : panel === "pause"
        ? "En pausa"
        : game.phase === "won"
          ? "¡Templo a salvo!"
          : "Fin de la partida";
  const soundLabel = sounds.muted ? "Activar sonido" : "Silenciar";
  const fullLabel = full ? "Salir de pantalla completa" : "Pantalla completa";
  return (
    <main className={s.shell} data-dev={process.env.NODE_ENV === "development"}>
      <div
        className={s.board}
        ref={stage}
        tabIndex={-1}
        aria-label="Tablero de canicas"
        aria-busy={game.busy}
        onPointerDown={(e) => {
          if (e.button === 0) {
            sounds.unlock();
            board.current?.aim(point(e), true);
          }
        }}
        onPointerMove={(e) => board.current?.aim(point(e))}
        onPointerLeave={() => board.current?.aim(null)}
        onPointerCancel={() => board.current?.aim(null)}
        onPointerUp={(e) => {
          if (e.button === 0 && e.isPrimary) {
            sounds.unlock();
            board.current?.fire(point(e));
          }
        }}
      >
        <canvas data-floor="" aria-hidden="true" />
        <img
          src="/assets/word-blast/jaguar.webp"
          className={s.guardian}
          alt=""
          draggable={false}
        />
        <canvas data-glass="" aria-hidden="true" />
        <canvas data-effects="" aria-hidden="true" />
        {game.gaps.map((b, i) => (
          <button
            key={b.group.word.english + b.index}
            data-gap=""
            className={s.gap}
            aria-label={pattern(b.group) + ", posición " + (b.index + 1)}
            onFocus={() => board.current?.selectGap(i)}
            onClick={(e) => {
              if (e.detail === 0) {
                sounds.unlock();
                board.current?.selectGap(i);
                board.current?.fire();
              }
            }}
          />
        ))}
        <span
          className={s.current}
          role="status"
          aria-label={"Letra actual " + game.ammo}
        />
        {game.next && (
          <button
            className={s.next}
            aria-label={"Cambiar a " + game.next}
            title="Intercambiar letras"
            onPointerDown={(e) => e.stopPropagation()}
            onPointerUp={(e) => e.stopPropagation()}
            onPointerMove={(e) => {
              e.stopPropagation();
              board.current?.aim(null);
            }}
            onClick={swap}
          >
            <span>
              <ArrowLeftRight />
              Siguiente
            </span>
          </button>
        )}
      </div>
      <header className={s.top}>
        <div className={s.logo}>
          {onExit && (
            <button aria-label={exitLabel} title={exitLabel} onClick={onExit}>
              <ArrowLeft />
            </button>
          )}
          <h1 lang="en">
            <Image
              src="/assets/word-blast/logo.png"
              alt="Marble Adventures"
              width={156}
              height={156}
              loading="eager"
            />
          </h1>
        </div>
        <div className={s.title}>
          <span>A1</span>
          <h2 lang="en">Rooms and furniture</h2>
        </div>
        <div className={s.options}>
          <button
            aria-label={soundLabel}
            title={soundLabel}
            onClick={() => {
              sounds.toggle();
              refresh();
            }}
          >
            {sounds.muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button
            aria-label="Cómo jugar"
            title="Cómo jugar"
            onClick={() => show("help")}
          >
            <CircleHelp />
          </button>
          {typeof document !== "undefined" && document.fullscreenEnabled && (
            <button
              aria-label={fullLabel}
              title={fullLabel}
              className={s.full}
              onClick={() => {
                if (full) void document.exitFullscreen();
                else void document.documentElement.requestFullscreen();
              }}
            >
              {full ? <Minimize /> : <Maximize />}
            </button>
          )}
          <button
            aria-label="Pausar partida"
            title="Pausa (Esc)"
            onClick={() => show("pause")}
          >
            <Pause fill="currentColor" />
          </button>
        </div>
      </header>
      <div className={s.status}>
        <div className={s.score}>
          <div>
            <Star fill="currentColor" />
            <span>
              <small>Puntos</small>
              <strong>{game.score.toLocaleString("es-PE")}</strong>
            </span>
          </div>
          <div>
            <BookOpen />
            <span>
              <small>Palabras</small>
              <strong>
                {game.completed.length}
                <em> / {deck.length}</em>
              </strong>
            </span>
          </div>
          {game.combo > 1 && (
            <div className={s.combo}>
              <Flame fill="currentColor" />×{Math.min(5, game.combo)}
            </div>
          )}
        </div>
        <div className={s.message} role="status">
          <span>
            Velocidad {speedMultiplier}×
            {game.combo > 1 && (
              <b className={s.mobileCombo}> · ×{Math.min(5, game.combo)}</b>
            )}
          </span>
          {feedback ? (
            <strong>{game.notice}</strong>
          ) : game.waiting ? (
            <strong>Entra la siguiente palabra…</strong>
          ) : aim ? (
            <strong lang="en" className={s.spelling}>
              {pattern(aim)}
            </strong>
          ) : game.freeze ? (
            <strong>Congelado · {Math.ceil(game.freeze)} s</strong>
          ) : game.danger ? (
            <strong>¡Cerca de la calavera!</strong>
          ) : (
            <strong>
              <MousePointerClick />
              Apunta al hueco y dispara
            </strong>
          )}
        </div>
        <div className={s.powers}>
          {requests.map((power) => {
            const { icon: Icon, name, text } = magic[power];
            const active =
              (power === "ice" && game.freeze > 0) ||
              (power === "hint" && game.hint > 0);
            const unavailable =
              game.busy ||
              !game.power[power] ||
              active ||
              (power === "rewind" && !game.canRewind);
            return (
              <button
                key={power}
                data-power={power}
                data-active={active}
                aria-label={name}
                aria-disabled={unavailable}
                title={text}
                onClick={() => useMagic(power)}
              >
                <Icon />
                <b>{game.power[power]}</b>
                <span>{name}</span>
              </button>
            );
          })}
        </div>
      </div>
      {failed && (
        <div className={s.loading}>
          Activa WebGL 2 en tu navegador para jugar.
          <button onClick={() => location.reload()}>Reintentar</button>
        </div>
      )}
      <dialog
        ref={dialog}
        className={s.dialog}
        aria-labelledby="wb-heading"
        onCancel={(e) => {
          e.preventDefault();
          if (panel !== "result") show(null);
        }}
      >
        {panel !== "result" && (
          <button
            className={s.close}
            aria-label="Cerrar"
            onClick={() => show(null)}
          >
            <X />
          </button>
        )}
        <h2 id="wb-heading">
          {panel === "help" ? (
            <CircleHelp />
          ) : panel === "pause" ? (
            <Pause />
          ) : game.phase === "won" ? (
            <Trophy />
          ) : (
            <Skull />
          )}
          {title}
        </h2>
        {panel === "help" ? (
          <Help />
        ) : panel === "result" ? (
          <Results game={game} sounds={sounds} />
        ) : (
          <p>
            {game.completed.length} de {deck.length} palabras · Velocidad{" "}
            {speedMultiplier}×
          </p>
        )}
        <div className={s.dialogActions}>
          {panel !== "result" && (
            <button onClick={() => show(null)}>
              <Play />
              Continuar
            </button>
          )}
          {panel !== "help" &&
            (onExit ? (
              <button onClick={onExit}>
                <ArrowLeft />
                {exitLabel}
              </button>
            ) : (
              <button onClick={reset}>
                <RotateCcw />
                {panel === "result" ? "Jugar otra vez" : "Reiniciar"}
              </button>
            ))}
        </div>
      </dialog>
    </main>
  );
}
