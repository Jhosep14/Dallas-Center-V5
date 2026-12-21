"use client";

import { GameLoading } from "@/views/games/components/GameLoading";

import type { CSSProperties } from "react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import sharedStyles from "@/views/games/components/game-shell.module.css";
import { Lives, ScoreLabel } from "@/views/games/components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "@/views/games/shared/playable";
import {
  useGameProgress,
  useRecordRoundOutcome,
} from "@/views/games/shared/progression-client";
import { indexChoices, shuffleChoices } from "@/views/games/shared/randomize";
import type {
  ProgressionLevel,
  VocabularyGame,
} from "@/views/games/shared/vocabulary/vocabulary.types";
import { EMPTY_WPM_READING, type WpmPlayable } from "./content";
import gameStyles from "./processing-information.module.css";

const styles = { ...sharedStyles, ...gameStyles };
const WPM_INCREASE = 30;
const REQUIRED_ACCURACY = 0.85;

type WpmProgress = ReturnType<typeof useGameProgress>;
type Phase =
  | "intro"
  | "reading"
  | "question"
  | "review"
  | "pace"
  | "complete"
  | "gameover";

export function ReadingRaceGame({ game }: Readonly<{ game: VocabularyGame }>) {
  const { locale } = useAccount();
  const level = useGameLevel("processing-information");
  const progress = useGameProgress("processing-information", level);
  if (!progress.hydrated)
    return (
      <WpmStatus
        level={level}
        title={game.name}
        message={
          locale === "es"
            ? "Comprobando tu progreso de lectura…"
            : "Checking your reading progress…"
        }
      />
    );
  return <WpmSetLoader game={game} level={level} progress={progress} />;
}

function WpmSetLoader({
  level,
  progress,
}: Readonly<{
  game: VocabularyGame;
  level: ProgressionLevel;
  progress: WpmProgress;
}>) {
  const { locale } = useAccount();
  const [activeBlock, setActiveBlock] = useState(progress.snapshot.block);
  const playable = usePlayableSet<WpmPlayable>(
    "processing-information",
    level,
    activeBlock,
    EMPTY_WPM_READING,
  );

  if (playable.error)
    return (
      <WpmStatus
        level={level}
        title={
          locale === "es" ? "Lectura no disponible" : "Reading unavailable"
        }
        message={playable.error}
        onRetry={playable.reload}
      />
    );
  if (
    !playable.setId ||
    (playable.loading && playable.content.checkpoints.length === 0)
  ) {
    return <GameLoading />;
  }

  return (
    <WpmRound
      content={playable.content}
      key={playable.setId}
      level={level}
      progress={progress}
      setCount={playable.setCount || 5}
      setId={playable.setId}
      onNextReading={() => {
        if (progress.snapshot.block !== activeBlock)
          setActiveBlock(progress.snapshot.block);
        else playable.reload();
      }}
    />
  );
}

function WpmStatus({
  level,
  title,
  message,
  onRetry,
}: Readonly<{
  level: ProgressionLevel;
  title: string;
  message: string;
  onRetry?: () => void;
}>) {
  const { locale } = useAccount();
  return (
    <main
      className={cx(styles, "game-stage", "reading-status-stage")}
      aria-busy={!onRetry}
    >
      <section className={cx(styles, "reading-status-card")}>
        <span>
          {locale === "es" ? "PALABRAS POR MINUTO" : "WORDS PER MINUTE"} ·{" "}
          {level}
        </span>
        <h1>{title}</h1>
        <p>{message}</p>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            {locale === "es" ? "INTENTAR DE NUEVO" : "TRY AGAIN"} <i>→</i>
          </button>
        )}
      </section>
    </main>
  );
}

function WpmRound({
  content,
  level,
  onNextReading,
  progress,
  setCount,
  setId,
}: Readonly<{
  content: WpmPlayable;
  level: ProgressionLevel;
  onNextReading: () => void;
  progress: WpmProgress;
  setCount: number;
  setId: string;
}>) {
  const { locale } = useAccount();
  const spanish = locale === "es";
  const checkpoints = content.checkpoints;
  const [phase, setPhase] = useState<Phase>("intro");
  const [checkpointIndex, setCheckpointIndex] = useState(0);
  const [visibleWordCount, setVisibleWordCount] = useState(0);
  const [wpm, setWpm] = useState(content.startingWpm);
  const [nextWpm, setNextWpm] = useState(content.startingWpm);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<number | null>(null);
  const [waitingForNext, setWaitingForNext] = useState(false);
  const [choices, setChoices] = useState(() =>
    indexChoices(checkpoints[0]?.options ?? []),
  );
  const checkpoint = checkpoints[checkpointIndex];
  const words = useMemo(
    () => checkpoint?.passage.split(/\s+/).filter(Boolean) ?? [],
    [checkpoint],
  );
  const currentWord = visibleWordCount > 0 ? words[visibleWordCount - 1] : null;
  const answerIsCorrect = selectedAnswer === checkpoint?.correctIndex;
  const finished = phase === "complete" || phase === "gameover";
  const passed =
    correctAnswers / Math.max(checkpoints.length, 1) >= REQUIRED_ACCURACY;

  useRecordRoundOutcome(
    progress,
    "processing-information",
    level,
    setId,
    finished ? (passed ? "passed" : "failed") : null,
    correctAnswers,
    checkpoints.length,
    setCount,
    REQUIRED_ACCURACY,
    true,
  );

  useEffect(() => {
    if (phase !== "reading" || words.length === 0) return;
    const timeout = window.setTimeout(() => {
      if (visibleWordCount >= words.length) setPhase("question");
      else setVisibleWordCount((value) => value + 1);
    }, 60_000 / wpm);
    return () => window.clearTimeout(timeout);
  }, [phase, visibleWordCount, words.length, wpm]);

  const advanceFromPace = useCallback(() => {
    setWpm(nextWpm);
    if (checkpointIndex + 1 >= checkpoints.length) {
      setPhase("complete");
      return;
    }
    const nextIndex = checkpointIndex + 1;
    setCheckpointIndex(nextIndex);
    setChoices(shuffleChoices(checkpoints[nextIndex].options));
    setSelectedAnswer(null);
    setVisibleWordCount(1);
    setPhase("reading");
  }, [checkpointIndex, checkpoints, nextWpm]);

  useEffect(() => {
    if (phase !== "review" || !answerIsCorrect) return;
    const timeout = window.setTimeout(() => setPhase("pace"), 1650);
    return () => window.clearTimeout(timeout);
  }, [answerIsCorrect, phase]);

  useEffect(() => {
    if (phase !== "pace") return;
    const timeout = window.setTimeout(advanceFromPace, 1350);
    return () => window.clearTimeout(timeout);
  }, [advanceFromPace, phase]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (phase === "question" && /^[123]$/.test(event.key)) {
        const displayedIndex = Number(event.key) - 1;
        const sourceIndex = choices[displayedIndex]?.sourceIndex;
        if (sourceIndex !== undefined) answer(sourceIndex);
      }
      if (
        phase === "review" &&
        !answerIsCorrect &&
        (event.key === "Enter" || event.key === " ")
      ) {
        event.preventDefault();
        continueAfterWrong();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  function begin() {
    setVisibleWordCount(1);
    setPhase("reading");
  }

  function answer(sourceIndex: number) {
    if (phase !== "question" || selectedAnswer !== null || !checkpoint) return;
    const correct = sourceIndex === checkpoint.correctIndex;
    setSelectedAnswer(sourceIndex);
    setNextWpm(correct ? wpm + WPM_INCREASE : wpm);
    if (correct) {
      setCorrectAnswers((value) => value + 1);
      setScore((value) => value + 100);
    } else {
      setLives((value) => value - 1);
    }
    window.setTimeout(() => setPhase("review"), 360);
  }

  function continueAfterWrong() {
    if (phase !== "review" || answerIsCorrect) return;
    if (lives <= 0) setPhase("gameover");
    else setPhase("pace");
  }

  if (waitingForNext)
    return (
      <WpmStatus
        level={level}
        title={
          spanish
            ? "Abriendo la siguiente lectura…"
            : "Opening the next reading…"
        }
        message={
          spanish
            ? "Seleccionando otro texto de tu bloque actual."
            : "Selecting another text from your current progression block."
        }
      />
    );
  if (!checkpoint)
    return (
      <WpmStatus
        level={level}
        title={spanish ? "Lectura no disponible" : "Reading unavailable"}
        message={
          spanish
            ? "Esta lectura no tiene puntos de control disponibles."
            : "This reading has no usable checkpoints."
        }
      />
    );
  if (finished) {
    return (
      <main className={cx(styles, "game-stage", "reading-result-stage", phase)}>
        <section className={cx(styles, "reading-result-metric")}>
          <span>
            {spanish ? "RITMO FINAL DE LECTURA" : "FINAL READING PACE"}
          </span>
          <strong>{wpm}</strong>
          <b>{spanish ? "PALABRAS POR MINUTO" : "WORDS PER MINUTE"}</b>
        </section>
        <section className={cx(styles, "reading-result-copy")}>
          <span>
            {spanish ? "PALABRAS POR MINUTO" : "WORDS PER MINUTE"} · {level} ·{" "}
            {spanish ? "BLOQUE" : "BLOCK"} {content.blockId}
          </span>
          <h1>
            {spanish
              ? passed
                ? "Lee, recuerda y avanza."
                : phase === "gameover"
                  ? "Mantén tu lugar."
                  : "Haz una lectura más limpia."
              : passed
                ? "Read, remember, rise."
                : phase === "gameover"
                  ? "Keep your place."
                  : "Build a cleaner run."}
          </h1>
          <p>
            {spanish
              ? `${correctAnswers} de ${checkpoints.length} correctas · ${score} puntos · ${passed ? "lectura aprobada" : "esta lectura vuelve a tu lista de práctica"}`
              : `${correctAnswers} of ${checkpoints.length} correct · ${score} points · ${passed ? "reading passed" : "this reading returns to your practice queue"}`}
          </p>
          <button
            type="button"
            onClick={() => {
              setWaitingForNext(true);
              onNextReading();
            }}
          >
            {spanish
              ? passed
                ? "SIGUIENTE LECTURA"
                : "SEGUIR PRACTICANDO"
              : passed
                ? "NEXT READING"
                : "CONTINUE PRACTICE"}{" "}
            <i>→</i>
          </button>
        </section>
      </main>
    );
  }

  return (
    <main
      className={cx(styles, "game-stage", "reading-stage", `phase-${phase}`)}
    >
      <header className={cx(styles, "reading-top")}>
        <ScoreLabel score={score} prefix="POINTS" />
        <span>
          {spanish ? "BLOQUE" : "BLOCK"} {content.blockId} · {setCount}{" "}
          {spanish ? "LECTURAS" : "READINGS"} ·{" "}
          {spanish ? "CONTROL" : "CHECKPOINT"} {checkpointIndex + 1} /{" "}
          {checkpoints.length}
        </span>
        <Lives count={lives} />
      </header>

      {phase === "intro" && (
        <section className={cx(styles, "reading-intro")}>
          <span>
            {spanish ? "PALABRAS POR MINUTO" : "WORDS PER MINUTE"} · {level}
          </span>
          <p>{content.title}</p>
          <strong>{wpm}</strong>
          <b>{spanish ? "PALABRAS POR MINUTO" : "WORDS PER MINUTE"}</b>
          <button type="button" onClick={begin}>
            {spanish ? "EMPEZAR" : "BEGIN"} <i>↗</i>
          </button>
          <small>
            {spanish
              ? "Lee una palabra a la vez. Recuerda los detalles."
              : "Read one word at a time. Remember the details."}
          </small>
        </section>
      )}

      {phase === "reading" && (
        <section className={cx(styles, "reading-stream")} aria-live="polite">
          <div className={cx(styles, "reading-stream-meta")}>
            <span>{spanish ? "LEE LA CASCADA" : "READ THE WATERFALL"}</span>
            <strong>
              {wpm} {spanish ? "PPM" : "WPM"}
            </strong>
            <small>{content.domain}</small>
          </div>
          <div className={cx(styles, "reading-lane")}>
            {currentWord && (
              <span
                className={cx(styles, "reading-word")}
                style={
                  {
                    "--word-duration": `${Math.max(220, 60_000 / wpm)}ms`,
                  } as CSSProperties
                }
                key={`${visibleWordCount}-${currentWord}`}
              >
                {currentWord}
              </span>
            )}
          </div>
          <div
            className={cx(styles, "reading-pace-rail")}
            aria-label={
              spanish
                ? `${visibleWordCount} de ${words.length} palabras mostradas`
                : `${visibleWordCount} of ${words.length} words shown`
            }
          >
            <i
              style={{
                height: `${Math.min(100, (visibleWordCount / Math.max(words.length, 1)) * 100)}%`,
              }}
            />
          </div>
        </section>
      )}

      {phase === "question" && (
        <section className={cx(styles, "reading-question")}>
          <span>
            {spanish ? "CONTROL DE COMPRENSIÓN" : "COMPREHENSION CHECK"} · {wpm}{" "}
            {spanish ? "PPM" : "WPM"}
          </span>
          <h1>{checkpoint.question}</h1>
          <div>
            {choices.map((choice, index) => (
              <button
                key={`${choice.sourceIndex}-${choice.value}`}
                type="button"
                onClick={() => answer(choice.sourceIndex)}
              >
                <span>{choice.value}</span>
                <i>{index + 1}</i>
              </button>
            ))}
          </div>
        </section>
      )}

      {phase === "review" && (
        <section className={cx(styles, "reading-review")}>
          <div
            className={cx(
              styles,
              "reading-review-card",
              answerIsCorrect && "is-automatic",
            )}
          >
            <span>
              {spanish ? "REVISIÓN DEL CONTROL" : "CHECKPOINT"}{" "}
              {checkpointIndex + 1}
              {spanish ? "" : " REVIEW"}
            </span>
            <h2>
              {spanish
                ? answerIsCorrect
                  ? "Respuesta correcta."
                  : "Compara tu respuesta."
                : answerIsCorrect
                  ? "Correct response."
                  : "Compare your response."}
            </h2>
            <q>{checkpoint.passage}</q>
            <dl>
              <div>
                <dt>{spanish ? "PREGUNTA" : "QUESTION"}</dt>
                <dd>{checkpoint.question}</dd>
              </div>
              <div>
                <dt>{spanish ? "RESPUESTA CORRECTA" : "CORRECT RESPONSE"}</dt>
                <dd>{checkpoint.options[checkpoint.correctIndex]}</dd>
              </div>
              <div>
                <dt>{spanish ? "TU RESPUESTA" : "YOUR RESPONSE"}</dt>
                <dd>
                  {selectedAnswer === null
                    ? spanish
                      ? "Sin respuesta"
                      : "No answer"
                    : checkpoint.options[selectedAnswer]}
                </dd>
              </div>
            </dl>
            {answerIsCorrect ? (
              <small>
                {spanish
                  ? "PREPARANDO EL SIGUIENTE RITMO…"
                  : "PREPARING THE NEXT PACE…"}
              </small>
            ) : (
              <button type="button" autoFocus onClick={continueAfterWrong}>
                {spanish ? "CONTINUAR" : "CONTINUE"} <i>→</i>
              </button>
            )}
          </div>
        </section>
      )}

      {phase === "pace" && (
        <section className={cx(styles, "reading-pace-reveal")}>
          <span>
            {spanish
              ? answerIsCorrect
                ? "RITMO AUMENTADO"
                : "RITMO SIN CAMBIOS"
              : answerIsCorrect
                ? "PACE INCREASED"
                : "PACE HOLDS"}
          </span>
          <strong>{nextWpm}</strong>
          <b>{spanish ? "PALABRAS POR MINUTO" : "WORDS PER MINUTE"}</b>
          <i>
            {spanish
              ? "LA SIGUIENTE CASCADA COMIENZA AUTOMÁTICAMENTE"
              : "THE NEXT WATERFALL STARTS AUTOMATICALLY"}
          </i>
        </section>
      )}
    </main>
  );
}
