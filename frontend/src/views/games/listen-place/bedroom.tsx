"use client";
import Link from "next/link";
import Image from "next/image";
import {
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Check,
  CircleHelp,
  ClipboardCheck,
  GraduationCap,
  Headphones,
  Maximize,
  Minimize,
  Hand,
  Move,
  RotateCcw,
  Trophy,
  Undo2,
  Volume2,
  X,
} from "lucide-react";
import {
  relativePoint,
  matches,
  shuffle,
  widths,
  sprites,
  type Answer,
  type Item,
  type Mode,
  type Point,
  type Track,
} from "./board";
import Player from "./player";
import s from "./bedroom.module.css";

const assets = "/assets/listen-place/bedroom/";

function Sprite({ name }: { name: keyof typeof sprites }) {
  const i = sprites[name];
  return (
    <span
      aria-hidden="true"
      className={s.sprite}
      style={{
        backgroundPosition:
          ((i % 4) * 100) / 3 + "% " + (i > 3 ? 100 : 0) + "%",
      }}
    />
  );
}
type Panel = "help" | "results" | Mode;
type Drag = { id: number; word: Item; x: number; y: number; moved: boolean };
export default function Bedroom({
  tracks,
  initialMode,
  catalog,
}: {
  tracks: Track[];
  initialMode: Mode;
  catalog: boolean;
}) {
  const [order, setOrder] = useState(() => shuffle(tracks));
  const [mode, setMode] = useState<Mode>(initialMode);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [plays, setPlays] = useState<number[]>([]);
  const [mistakes, setMistakes] = useState<Set<number>>(new Set());
  const [panel, setPanel] = useState<Panel | null>(null);
  const [choice, setChoice] = useState<Item>();
  const [draft, setDraft] = useState<Answer>();
  const [cursor, setCursor] = useState<Point>();
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [message, setMessage] = useState("");
  const [sound, setSound] = useState<number>();
  const [full, setFull] = useState(false);
  const [advancing, setAdvancing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLSpanElement>(null);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const audio = useRef<HTMLAudioElement>(null);
  const advance = useRef<ReturnType<typeof setTimeout>>(undefined);
  const generation = useRef(0);
  const exercise = mode === "practice";
  const fromAssessment = initialMode === "assessment";
  const returnHref = fromAssessment ? "/games/assessment" : "/games";
  const total = tracks.length;
  const done = answers.length === total;
  const index = Math.min(answers.length, total - 1);
  const count = plays[index] || 0;
  const limit = !exercise && count >= 3;
  const ready = count > 0 && !done && !advancing;
  const active = sound !== undefined;
  const score = answers.filter((a, i) => matches(tracks[i], a)).length;
  const pieces = draft ? [...answers, draft] : answers;
  const results = panel === "results";
  const [assetError, setAssetError] = useState(false);

  useEffect(() => {
    const sync = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", sync);
    const player = audio.current!;
    return () => {
      generation.current++;
      player.pause();
      clearTimeout(advance.current);
      document.removeEventListener("fullscreenchange", sync);
    };
  }, []);
  useEffect(() => {
    if (panel) dialog.current?.showModal();
    else dialog.current?.close();
  }, [panel]);

  function stop() {
    generation.current++;
    audio.current?.pause();
    setSound(undefined);
    setProgress(0);
  }
  async function listen(i: number, review = false) {
    const player = audio.current!;
    if (!review && !exercise && (plays[i] || 0) >= 3) return;
    stop();
    const token = generation.current;
    setMessage("");
    setSound(i);
    player.src = assets + tracks[i].audio;
    try {
      await player.play();
      if (token !== generation.current) return;
      if (!review)
        setPlays((prev) => {
          const next = prev.slice();
          next[i] = (prev[i] || 0) + 1;
          return next;
        });
    } catch {
      if (token !== generation.current) return;
      setSound(undefined);
      setMessage("Pulsa para escuchar la pista.");
    }
  }
  function clearDrag() {
    drag.current = null;
    setDragging(false);
    setCursor(undefined);
    setChoice(undefined);
  }
  function openPanel(next: Panel | null) {
    stop();
    clearTimeout(advance.current);
    setAdvancing(false);
    clearDrag();
    setMessage("");
    setPanel(next);
  }
  function restart(next: Mode) {
    openPanel(null);
    setMode(next);
    setDraft(undefined);
    setProgress(0);
    setAnswers([]);
    setMistakes(new Set());
    setPlays([]);
    setOrder(shuffle(tracks));
  }
  function switchMode(next: Mode) {
    if (mode === next) return;
    if (answers.length || plays.length) openPanel(next);
    else restart(next);
  }
  function undo() {
    openPanel(null);
    setProgress(0);
    if (draft) setDraft(undefined);
    else setAnswers((prev) => prev.slice(0, -1));
  }
  function canMove(word: Item) {
    return !advancing && (ready || pieces.some((a) => a.word === word));
  }
  function place(word: Item, point: Point) {
    clearDrag();
    if (!canMove(word)) return;
    const answer = { word, x: point.x, y: point.y };
    const prior = answers.findIndex((a) => a.word === word);
    if (prior >= 0) {
      setAnswers((prev) => prev.map((a, i) => (i === prior ? answer : a)));
      const retry = exercise && !matches(tracks[prior], answer);
      if (retry) setMistakes((prev) => new Set(prev).add(prior));
      setMessage(retry ? "Revisa la posición de este objeto." : "");
      return;
    }
    if (exercise && !matches(tracks[index], answer)) {
      setDraft(answer);
      setMistakes((prev) => new Set(prev).add(index));
      setMessage("Inténtalo de nuevo.");
      return;
    }
    stop();
    setDraft(undefined);
    setAnswers([...answers, answer]);
    setProgress(0);
    setMessage(exercise ? "Correcto" : "Respuesta guardada");
    setAdvancing(true);
    advance.current = setTimeout(() => {
      setAdvancing(false);
      setMessage("");
      if (index + 1 === total) {
        if (exercise) openPanel("results");
      } else if (exercise || (plays[index + 1] || 0) < 3) {
        void listen(index + 1);
      }
    }, 600);
  }
  function select(word: Item, keyboard: boolean) {
    if (!canMove(word)) {
      if (!advancing && !done) setMessage("Escucha la pista primero.");
      return;
    }
    setMessage("");
    const next = choice === word ? undefined : word;
    setChoice(next);
    setCursor(
      keyboard && next
        ? (pieces.find((a) => a.word === word) ?? { x: 50, y: 50 })
        : undefined,
    );
  }
  function at(e: MouseEvent) {
    return relativePoint(
      room.current!.getBoundingClientRect(),
      e.clientX,
      e.clientY,
    );
  }
  function down(e: PointerEvent<HTMLButtonElement>, word: Item) {
    dragged.current = false;
    if (!e.isPrimary || e.button !== 0 || drag.current || !canMove(word))
      return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = {
      id: e.pointerId,
      word,
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
    setCursor(undefined);
    setMessage("");
  }
  function move(e: PointerEvent) {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return;
    d.moved = true;
    dragged.current = true;
    setChoice(d.word);
    setDragging(true);
    const ghostNode = ghost.current!;
    ghostNode.style.left = e.clientX + "px";
    ghostNode.style.top = e.clientY + "px";
    ghostNode.style.width =
      (room.current!.clientWidth * widths[d.word]) / 100 + "px";
  }
  function up(e: PointerEvent) {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    const point = at(e);
    if (point) place(d.word, point);
    else clearDrag();
  }
  function interactions(word: Item) {
    return {
      "aria-label": word,
      "aria-pressed": choice === word,
      "data-drag": dragging && choice === word,
      onPointerDown: (e: PointerEvent<HTMLButtonElement>) => down(e, word),
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: clearDrag,
      onLostPointerCapture: () => {
        if (drag.current) clearDrag();
      },
      onClick: (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        if (e.detail && dragged.current) return;
        if (
          e.detail &&
          choice &&
          choice !== word &&
          room.current?.contains(e.currentTarget)
        ) {
          const point = at(e);
          if (point) place(choice, point);
          return;
        }
        select(word, e.detail === 0);
      },
    };
  }
  const note =
    message ||
    (cursor
      ? "Usa las flechas y pulsa Intro."
      : done
        ? "Puedes mover los objetos antes de comprobar."
        : choice
          ? "Coloca el objeto en la habitación."
          : ready
            ? "Arrastra el objeto a su lugar."
            : "Escucha la pista y coloca el objeto.");
  return (
    <main
      className={s.shell}
      lang="es"
      onKeyDown={(e) => {
        if (panel) return;
        if (e.key === "Escape") {
          clearDrag();
          return;
        }
        if (!cursor || !choice) return;
        const step = e.shiftKey ? 1 : 4;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          place(choice, cursor);
        } else if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          setCursor({
            x: Math.max(
              0,
              Math.min(
                100,
                cursor.x +
                  (e.key === "ArrowRight"
                    ? step
                    : e.key === "ArrowLeft"
                      ? -step
                      : 0),
              ),
            ),
            y: Math.max(
              0,
              Math.min(
                100,
                cursor.y +
                  (e.key === "ArrowDown"
                    ? step
                    : e.key === "ArrowUp"
                      ? -step
                      : 0),
              ),
            ),
          });
        }
      }}
    >
      <audio
        ref={audio}
        onEnded={() => {
          setSound(undefined);
          setProgress(0);
        }}
        onTimeUpdate={(e) => {
          const a = e.currentTarget;
          if (!panel && a.duration && !a.paused)
            setProgress(a.currentTime / a.duration);
        }}
      />
      <div className={s.layout}>
        <header className={s.header}>
          <h1 lang="en">
            {catalog ? (
              <>
                <Link
                  className={s.mark}
                  href={returnHref}
                  aria-label={
                    fromAssessment ? "Back to Assessment" : "Back to games"
                  }
                >
                  <ArrowLeft />
                </Link>
                <Image
                  className={s.logo}
                  alt="DRAGOP"
                  src="/assets/listen-place/dragop.png"
                  width={384}
                  height={216}
                />
              </>
            ) : (
              <>
                <span className={s.mark}>
                  <AudioLines />
                </span>
                Listen &amp; Place
              </>
            )}
          </h1>
          <div className={s.topic} lang="en">
            Bedroom <b>A1</b>
          </div>
          <div className={s.modes} role="group" aria-label="Modo">
            <button
              aria-pressed={exercise}
              onClick={() => switchMode("practice")}
            >
              <GraduationCap />
              Práctica
            </button>
            <button
              aria-pressed={!exercise}
              onClick={() => switchMode("assessment")}
            >
              <ClipboardCheck />
              Evaluación
            </button>
          </div>
          <div className={s.tools}>
            <button
              aria-label="Cómo jugar"
              title="Cómo jugar"
              onClick={() => openPanel("help")}
            >
              <CircleHelp />
            </button>
            {document.fullscreenEnabled && (
              <button
                title={
                  full ? "Salir de pantalla completa" : "Pantalla completa"
                }
                aria-label={
                  full ? "Salir de pantalla completa" : "Pantalla completa"
                }
                onClick={() =>
                  full
                    ? void document.exitFullscreen()
                    : void document.documentElement.requestFullscreen()
                }
              >
                {full ? <Minimize /> : <Maximize />}
              </button>
            )}
          </div>
        </header>
        <div className={s.game}>
          <div
            ref={room}
            className={s.room}
            data-selecting={!!choice}
            onClick={(e) => {
              if (!choice || dragging) return;
              const point = at(e);
              if (point) place(choice, point);
            }}
          >
            <img
              alt="Habitación con cama, puerta, ventana, silla y mesa"
              className={s.scene}
              src={assets + "room.png"}
              draggable={false}
              onError={() => setAssetError(true)}
            />
            {pieces.map(({ word, x, y }) => (
              <button
                key={word}
                className={s.placed}
                {...interactions(word)}
                style={{
                  left: x + "%",
                  top: y + "%",
                  width: widths[word] + "%",
                }}
              >
                <Sprite name={word} />
              </button>
            ))}
            {cursor && choice && (
              <span
                className={s.preview}
                style={{
                  left: cursor.x + "%",
                  top: cursor.y + "%",
                  width: widths[choice] + "%",
                }}
              >
                <Sprite name={choice} />
              </span>
            )}
            {assetError && (
              <div className={s.loading}>
                <button onClick={() => location.reload()}>
                  Volver a cargar la escena
                </button>
              </div>
            )}
          </div>
          <aside className={s.panel}>
            <div className={s.progress}>
              <div className={s.track}>
                <Headphones />
                <strong>
                  Pista {index + 1} <span>de {total}</span>
                </strong>
                {((!exercise && answers.length > 0) || draft) && (
                  <button
                    onClick={undo}
                    title="Deshacer última respuesta"
                    aria-label="Deshacer última respuesta"
                  >
                    <Undo2 />
                  </button>
                )}
              </div>
              <div className={s.steps} aria-hidden="true">
                {tracks.map((t, i) => (
                  <i
                    key={t.word}
                    data-status={
                      i < answers.length
                        ? "finished"
                        : i === index
                          ? "current"
                          : "future"
                    }
                  />
                ))}
              </div>
            </div>
            {done ? (
              <button className={s.play} onClick={() => openPanel("results")}>
                <Check />
                {exercise ? "Ver resultado" : "Comprobar"}
              </button>
            ) : (
              <Player
                src={assets + tracks[index].audio}
                progress={progress}
                playing={active && !results}
                limited={limit}
                disabled={advancing}
                plays={count}
                practice={exercise}
                listen={() => void listen(index)}
              />
            )}
            <div
              className={s.hint}
              role="status"
              data-error={message === "Inténtalo de nuevo."}
            >
              {advancing && exercise ? <Check /> : <Hand />}
              {note}
            </div>
            <div className={s.tray} role="group" aria-label="Objetos">
              {order.map((word) => {
                const used = pieces.some((a) => a.word === word);
                return (
                  <button
                    key={word}
                    className={s.tile}
                    {...interactions(word)}
                    data-used={used}
                    disabled={advancing || (done && !used)}
                    title={used ? "Mover de nuevo" : undefined}
                  >
                    <Sprite name={word} />
                    {used && <Move />}
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
      <span className={s.ghost} ref={ghost} hidden={!dragging}>
        {choice && <Sprite name={choice} />}
      </span>
      <dialog
        className={s.dialog}
        ref={dialog}
        aria-labelledby="listening-dialog"
        onCancel={(e) => {
          e.preventDefault();
          if (!results) openPanel(null);
        }}
      >
        {!results && (
          <button
            className={s.close}
            aria-label="Cerrar"
            onClick={() => openPanel(null)}
          >
            <X />
          </button>
        )}
        {panel === "help" ? (
          <>
            <h2 id="listening-dialog">Cómo jugar</h2>
            <p>
              Escucha una pista en inglés. Arrastra el objeto que oyes al lugar
              indicado, o toca el objeto y después el lugar. Puedes mover los
              objetos de nuevo. Con el teclado, selecciona un objeto, usa las
              flechas y pulsa Intro.
            </p>
            <p>
              <b>Práctica</b> · Puedes repetir cada pista sin límite. Si fallas,
              vuelve a intentarlo. La siguiente pista empieza al acertar.
            </p>
            <p>
              <b>Evaluación</b> · Tienes una escucha y dos repeticiones por
              pista. Puedes deshacer respuestas sin recuperar escuchas.
              Comprueba las siete al final.
            </p>
            <button className={s.play} onClick={() => openPanel(null)}>
              Entendido <ArrowRight />
            </button>
          </>
        ) : results ? (
          <>
            <h2 id="listening-dialog">
              <Trophy />
              {exercise && score === total
                ? "Habitación lista"
                : "Resultado"} · {score}/{total}
            </h2>
            <p>
              {exercise
                ? total - mistakes.size + " de 7 al primer intento. "
                : ""}
              Escucha las pistas para repasar.
            </p>
            <div className={s.review}>
              {tracks.map((track, i) => (
                <button
                  key={track.word}
                  data-correct={!!answers[i] && matches(track, answers[i])}
                  onClick={() => (sound === i ? stop() : void listen(i, true))}
                  aria-pressed={sound === i}
                >
                  <Volume2 />
                  <span>
                    <b lang="en">{track.english}</b>
                    {track.spanish}
                  </span>
                  {answers[i] && matches(track, answers[i]) ? <Check /> : <X />}
                </button>
              ))}
            </div>
            <button className={s.play} onClick={() => restart(mode)}>
              <RotateCcw />
              Jugar otra vez
            </button>
            {catalog && (
              <Link className={s.returnLink} href={returnHref}>
                <ArrowLeft size={17} />{" "}
                {fromAssessment ? "Volver a Assessment" : "Volver a juegos"}
              </Link>
            )}
          </>
        ) : (
          panel && (
            <>
              <h2 id="listening-dialog">¿Cambiar de modo?</h2>
              <p>
                Se iniciará una nueva partida y se borrarán tus respuestas
                actuales.
              </p>
              <button className={s.play} onClick={() => restart(panel)}>
                Cambiar a {panel === "practice" ? "práctica" : "evaluación"}
              </button>
            </>
          )
        )}
      </dialog>
    </main>
  );
}
