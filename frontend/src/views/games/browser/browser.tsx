"use client";

import { GameLoading } from "@/views/games/components/GameLoading";

import Image from "next/image";
import { useState } from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { ScoreLabel } from "@/views/games/components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "@/views/games/shared/playable";
import {
  useGameProgress,
  useRecordRoundOutcome,
} from "@/views/games/shared/progression-client";
import type {
  ProgressionLevel,
  VocabularyGame,
} from "@/views/games/shared/vocabulary/vocabulary.types";
import styles from "./browser.module.css";

type BrowserImage = {
  src: string;
  alt: string;
  caption?: string;
  creator?: string;
  creatorUrl?: string;
  provider?: "unsplash" | "pexels" | "user";
  license?: string;
  sourceUrl?: string;
};
type BrowserQuestion = {
  id: string;
  category: string;
  question: string;
  options: string[];
  correctIndex: number;
  evidenceQuote: string;
  feedback: string;
};

export type BrowserPlayable = {
  title: string;
  format: string;
  targetReadingLevel: string;
  readingParagraphs: string[];
  readingWordCount: number;
  readingImage: BrowserImage;
  questions: BrowserQuestion[];
  progressionUnit: number;
  blockId: number;
  sourceUnitId?: string;
};

const EMPTY_READING: BrowserPlayable = {
  title: "Loading your reading…",
  format: "reading",
  targetReadingLevel: "",
  readingParagraphs: [],
  readingWordCount: 0,
  readingImage: { src: "/games/browser-dm.webp", alt: "Browser" },
  questions: [],
  progressionUnit: 1,
  blockId: 1,
};

export function BrowserGame({ game }: Readonly<{ game: VocabularyGame }>) {
  const { locale } = useAccount();
  const level = useGameLevel("browser");
  const progress = useGameProgress("browser", level);
  if (!progress.hydrated)
    return (
      <BrowserStatus
        level={level}
        title={game.name}
        message={
          locale === "es"
            ? "Comprobando tu progreso de lectura…"
            : "Checking your reading progress…"
        }
      />
    );
  return <BrowserSetLoader game={game} level={level} progress={progress} />;
}

type BrowserProgress = ReturnType<typeof useGameProgress>;

function BrowserStatus({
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
    <main className={styles.statusStage} aria-busy={!onRetry}>
      <section className={styles.statusDialog}>
        <span>BROWSER · {level}</span>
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

function BrowserSetLoader({
  level,
  progress,
}: Readonly<{
  game: VocabularyGame;
  level: ProgressionLevel;
  progress: BrowserProgress;
}>) {
  const { locale } = useAccount();
  const [activeBlock, setActiveBlock] = useState(progress.snapshot.block);
  const playable = usePlayableSet<BrowserPlayable>(
    "browser",
    level,
    activeBlock,
    EMPTY_READING,
  );
  if (playable.error)
    return (
      <BrowserStatus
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
    (playable.loading && playable.content.questions.length === 0)
  ) {
    return <GameLoading />;
  }
  return (
    <BrowserRound
      key={playable.setId}
      content={playable.content}
      level={level}
      onNextReading={() => {
        if (progress.snapshot.block !== activeBlock)
          setActiveBlock(progress.snapshot.block);
        else playable.reload();
      }}
      progress={progress}
      setCount={playable.setCount || 5}
      setId={playable.setId}
    />
  );
}

type Phase = "reading" | "result";

function BrowserRound({
  content,
  level,
  onNextReading,
  progress,
  setCount,
  setId,
}: Readonly<{
  content: BrowserPlayable;
  level: ProgressionLevel;
  onNextReading: () => void;
  progress: BrowserProgress;
  setCount: number;
  setId: string;
}>) {
  const { locale } = useAccount();
  const spanish = locale === "es";
  const [phase, setPhase] = useState<Phase>("reading");
  const [activeQuestionIndex, setActiveQuestionIndex] = useState<number | null>(
    null,
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [waitingForNext, setWaitingForNext] = useState(false);
  const [finalScore, setFinalScore] = useState(0);
  const questions = content.questions;
  const readingImage = content.readingImage?.src
    ? content.readingImage
    : EMPTY_READING.readingImage;
  const activeQuestion =
    activeQuestionIndex === null ? null : questions[activeQuestionIndex];
  const activeAnswerIndex = activeQuestion
    ? answers[activeQuestion.id]
    : undefined;
  const evidenceQuestion =
    activeQuestion &&
    activeAnswerIndex !== undefined &&
    activeAnswerIndex !== activeQuestion.correctIndex
      ? activeQuestion
      : null;
  const answeredCount = Object.keys(answers).length;
  const liveCorrectCount = questions.reduce(
    (total, question) =>
      total + (answers[question.id] === question.correctIndex ? 1 : 0),
    0,
  );
  const completedIds =
    progress.snapshot.completedSetIdsByBlock[String(content.blockId)] ?? [];
  const completedInBlock = completedIds.length;
  const passed = finalScore >= 5;

  useRecordRoundOutcome(
    progress,
    "browser",
    level,
    setId,
    phase === "result" ? (passed ? "passed" : "failed") : null,
    finalScore,
    questions.length,
    setCount,
    0.8,
    true,
  );

  function answer(question: BrowserQuestion, optionIndex: number) {
    if (answers[question.id] !== undefined) return;
    setAnswers((current) => ({ ...current, [question.id]: optionIndex }));
  }

  function completeReading() {
    if (answeredCount !== questions.length) return;
    setFinalScore(liveCorrectCount);
    moveToPhase("result");
  }

  function nextReading() {
    moveToPhase("reading");
    setActiveQuestionIndex(null);
    setAnswers({});
    setFinalScore(0);
    setWaitingForNext(true);
    onNextReading();
  }

  function moveToPhase(nextPhase: Phase) {
    setPhase(nextPhase);
    window.requestAnimationFrame(() =>
      window.scrollTo({ top: 0, left: 0, behavior: "auto" }),
    );
  }

  if (waitingForNext)
    return (
      <BrowserStatus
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

  if (phase === "result") {
    const displayedProgress = Math.min(
      4,
      completedInBlock + (passed && !completedIds.includes(setId) ? 1 : 0),
    );
    return (
      <main className={styles.resultStage}>
        <section className={styles.resultCopy}>
          <span>
            BROWSER · {level} · {spanish ? "BLOQUE" : "BLOCK"} {content.blockId}
          </span>
          <h1>
            {spanish
              ? passed
                ? "Conectaste todas las pistas."
                : "Lee entre líneas."
              : passed
                ? "Every clue connected."
                : "Read between the lines."}
          </h1>
          <p>
            {spanish
              ? `${finalScore} de 6 correctas · ${passed ? "lectura aprobada" : "se requieren cinco respuestas correctas"}`
              : `${finalScore} of 6 correct · ${passed ? "reading passed" : "five correct answers are required"}`}
          </p>
          <div className={styles.resultProgress}>
            <small>{spanish ? "PROGRESO DEL BLOQUE" : "BLOCK PROGRESS"}</small>
            <strong>{displayedProgress} / 4</strong>
            <em>{spanish ? "lecturas aprobadas" : "readings passed"}</em>
          </div>
          <button type="button" onClick={nextReading}>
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
    <main className={styles.readingStage}>
      <header className={styles.readingTop}>
        <ScoreLabel score={liveCorrectCount * 100} prefix="POINTS" />
        <span>
          BROWSER · {level} · {spanish ? "BLOQUE" : "BLOCK"} {content.blockId} ·{" "}
          {completedInBlock} / 4 {spanish ? "APROBADAS" : "PASSED"}
        </span>
      </header>
      <div className={styles.readingLayout}>
        <article className={styles.passage}>
          <span className={styles.kicker}>
            {content.format.toUpperCase()} · {content.targetReadingLevel}{" "}
            {spanish ? "TEXTO" : "TEXT"} · {content.readingWordCount}{" "}
            {spanish ? "PALABRAS" : "WORDS"}
          </span>
          <h1>{content.title}</h1>
          <figure className={styles.passageImage}>
            <Image
              src={readingImage.src}
              alt={readingImage.alt}
              fill
              sizes="(max-width: 900px) 92vw, 58vw"
            />
          </figure>
          <div className={styles.passageCopy}>
            {content.readingParagraphs.map((paragraph, index) => (
              <p key={`${index}-${paragraph.slice(0, 24)}`}>
                {renderParagraphWithEvidence(paragraph, evidenceQuestion)}
              </p>
            ))}
          </div>
        </article>
        <aside className={styles.questionRail}>
          <div className={styles.railHeading}>
            <span>{spanish ? "MESA DE EVIDENCIAS" : "EVIDENCE DESK"}</span>
            <strong>
              {answeredCount} / {questions.length}
            </strong>
          </div>
          <nav
            className={styles.categories}
            aria-label={spanish ? "Preguntas de lectura" : "Reading questions"}
          >
            {questions.map((question, index) => {
              const selected = activeQuestionIndex === index;
              const answerIndex = answers[question.id];
              const answered = answerIndex !== undefined;
              const correct = answered && answerIndex === question.correctIndex;
              return (
                <button
                  className={`${selected ? styles.activeCategory : ""} ${correct ? styles.solvedCategory : ""} ${answered && !correct ? styles.attemptedCategory : ""}`}
                  key={question.id}
                  onClick={() => setActiveQuestionIndex(index)}
                  type="button"
                >
                  <span>
                    <small>{String(index + 1).padStart(2, "0")}</small>
                    {question.category.toUpperCase()}
                  </span>
                  <b>{correct ? "✓" : answered ? "!" : "→"}</b>
                </button>
              );
            })}
          </nav>
          {activeQuestion ? (
            <QuestionPanel
              question={activeQuestion}
              answerIndex={activeAnswerIndex}
              onAnswer={(optionIndex) => answer(activeQuestion, optionIndex)}
            />
          ) : (
            <div className={styles.questionPrompt}>
              <span>{spanish ? "CÓMO CONTINUAR" : "HOW TO CONTINUE"}</span>
              <h2>
                {spanish
                  ? "Elige una categoría de evidencia."
                  : "Choose an evidence category."}
              </h2>
              <p>
                {spanish
                  ? "La pregunta relacionada se abrirá aquí mientras la lectura completa sigue visible."
                  : "The related question will open here while the full reading stays visible."}
              </p>
            </div>
          )}
          <button
            className={styles.completeButton}
            disabled={answeredCount !== questions.length}
            type="button"
            onClick={completeReading}
          >
            {spanish
              ? answeredCount === questions.length
                ? "COMPLETAR LECTURA"
                : `${questions.length - answeredCount} PREGUNTAS RESTANTES`
              : answeredCount === questions.length
                ? "COMPLETE READING"
                : `${questions.length - answeredCount} QUESTIONS REMAIN`}{" "}
            <i>→</i>
          </button>
        </aside>
      </div>
    </main>
  );
}

function QuestionPanel({
  question,
  answerIndex,
  onAnswer,
}: Readonly<{
  question: BrowserQuestion;
  answerIndex: number | undefined;
  onAnswer: (optionIndex: number) => void;
}>) {
  const { locale } = useAccount();
  const spanish = locale === "es";
  const answered = answerIndex !== undefined;
  const correct = answered && answerIndex === question.correctIndex;
  return (
    <section className={styles.questionPanel}>
      <span>{question.category.toUpperCase()}</span>
      <h2>{question.question}</h2>
      <div className={styles.options}>
        {question.options.map((option, index) => {
          const selected = answerIndex === index;
          const optionIsCorrect = answered && index === question.correctIndex;
          const optionIsWrong =
            answered && selected && index !== question.correctIndex;
          return (
            <button
              className={`${optionIsCorrect ? styles.correctOption : ""} ${optionIsWrong ? styles.wrongOption : ""}`}
              disabled={answered}
              key={option}
              onClick={() => onAnswer(index)}
              type="button"
            >
              <i>{String.fromCharCode(65 + index)}</i>
              <span>{option}</span>
            </button>
          );
        })}
      </div>
      {answered && (
        <div
          className={`${styles.correction} ${correct ? styles.correctCorrection : ""}`}
          role="status"
        >
          <strong>
            {correct
              ? spanish
                ? "EVIDENCIA CONFIRMADA"
                : "EVIDENCE CONFIRMED"
              : `${spanish ? "RESPUESTA CORRECTA" : "CORRECT ANSWER"} · ${question.options[question.correctIndex]}`}
          </strong>
          <q>{question.evidenceQuote}</q>
        </div>
      )}
    </section>
  );
}

function renderParagraphWithEvidence(
  paragraph: string,
  question: BrowserQuestion | null,
) {
  if (!question?.evidenceQuote) return paragraph;
  const index = paragraph
    .toLocaleLowerCase()
    .indexOf(question.evidenceQuote.toLocaleLowerCase());
  if (index < 0) return paragraph;
  const end = index + question.evidenceQuote.length;
  return (
    <>
      {paragraph.slice(0, index)}
      <mark>{paragraph.slice(index, end)}</mark>
      {paragraph.slice(end)}
    </>
  );
}
