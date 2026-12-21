"use client";

import { GameLoading } from "@/views/games/components/GameLoading";
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useState } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import { Lives, ResultDialog } from "@/views/games/components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "@/views/games/shared/playable";
import {
  useGameProgress,
  useRecordRoundOutcome,
} from "@/views/games/shared/progression-client";
import {
  indexChoices,
  shuffle,
  shuffleChoices,
} from "@/views/games/shared/randomize";
import type { VocabularyGame } from "@/views/games/shared/vocabulary/vocabulary.types";
import { deepVocabularyQuestionsByLevel, type DeepQuestion } from "./content";
import styles from "./deep-vocabulary.module.css";
import { DeepSeaScene } from "./DeepSeaScene";

function roundForBlock(
  questions: DeepQuestion[],
  block: number,
): DeepQuestion[] {
  const currentBlock = questions.filter(
    (question) => Math.ceil((question.progressionUnit ?? 1) / 3) === block,
  );
  return (currentBlock.length ? currentBlock : questions).slice(0, 10);
}

function randomRoundForBlock(
  questions: DeepQuestion[],
  block: number,
): DeepQuestion[] {
  return shuffle(roundForBlock(questions, block));
}

interface DeepVocabularyGameProps {
  game: VocabularyGame;
}

export function DeepVocabularyGame({
  game,
}: Readonly<DeepVocabularyGameProps>) {
  const { locale } = useAccount();
  const spanish = locale === "es";
  const [gameState, setGameState] = useState<
    "diving" | "playing" | "won" | "gameover"
  >("playing");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const [speedBonus, setSpeedBonus] = useState<number | null>(null);
  const level = useGameLevel("deep-vocabulary");
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const progress = useGameProgress("deep-vocabulary", level);
  const block = progress.snapshot.block;
  const fallbackQuestions = deepVocabularyQuestionsByLevel as Record<
    string,
    DeepQuestion[]
  >;
  const questions = (
    fallbackQuestions[level] ??
    fallbackQuestions.A2 ??
    []
  ).slice(0, 10);
  const initialRound = roundForBlock(questions, block);
  const [roundQuestions, setRoundQuestions] =
    useState<DeepQuestion[]>(initialRound);
  const [shuffledOptions, setShuffledOptions] = useState(() =>
    indexChoices(initialRound[0]?.options ?? []),
  );
  const playable = usePlayableSet<{ questions: DeepQuestion[] }>(
    "deep-vocabulary",
    level,
    block,
    { questions: initialRound },
  );
  useRecordRoundOutcome(
    progress,
    "deep-vocabulary",
    level,
    playable.setId,
    gameState === "won" || gameState === "gameover" ? gameState : null,
    correctAnswers,
    roundQuestions.length || 10,
    playable.setCount || 15,
  );

  useEffect(() => {
    if (!playable.content.questions?.length) return;
    const nextRound = randomRoundForBlock(playable.content.questions, block);
    setRoundQuestions(nextRound);
    setCurrentIndex(0);
    setShuffledOptions(shuffleChoices(nextRound[0]?.options ?? []));
    setGameState("playing");
    setScore(0);
    setLives(3);
    setCorrectAnswers(0);
    setSelectedIndex(null);
    setFeedback(null);
  }, [block, playable.content.questions]);

  const currentQ: DeepQuestion | undefined = roundQuestions[currentIndex];

  const advance = useCallback(() => {
    setGameState("playing");
    setSelectedIndex(null);
    setFeedback(null);
    setSpeedBonus(null);

    if (currentIndex + 1 < roundQuestions.length) {
      setShuffledOptions(
        shuffleChoices(roundQuestions[currentIndex + 1].options),
      );
      setCurrentIndex((index) => index + 1);
    } else {
      setGameState("won");
    }
  }, [currentIndex, roundQuestions]);

  const continueAfterWrong = useCallback(() => {
    if (feedback !== "wrong") return;
    if (lives <= 0) {
      setGameState("gameover");
      return;
    }
    advance();
  }, [advance, feedback, lives]);

  const handleSelectOption = useCallback(
    (idx: number) => {
      if (selectedIndex !== null || gameState !== "playing" || !currentQ)
        return;
      setSelectedIndex(idx);

      const isCorrect =
        shuffledOptions[idx]?.sourceIndex === currentQ.correctIndex;
      if (isCorrect) {
        setGameState("diving");
        setFeedback("correct");
        const bonus = 52;
        setSpeedBonus(bonus);
        setScore((s) => s + 100 + bonus);
        setCorrectAnswers((value) => value + 1);

        window.setTimeout(advance, 1100);
      } else {
        setFeedback("wrong");
        setLives((value) => value - 1);
      }
    },
    [advance, currentQ, gameState, selectedIndex, shuffledOptions],
  );

  // Keyboard shortcut handlers (1 = top option, 2 = bottom option, Enter/Space = continue)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameState === "playing" && selectedIndex === null) {
        if (e.key === "1") {
          handleSelectOption(0);
        } else if (e.key === "2") {
          handleSelectOption(1);
        }
      } else if (feedback === "wrong" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        continueAfterWrong();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    continueAfterWrong,
    feedback,
    gameState,
    handleSelectOption,
    selectedIndex,
  ]);

  const handleRestart = () => {
    const nextRound = randomRoundForBlock(
      playable.content.questions?.length
        ? playable.content.questions
        : questions,
      block,
    );
    setRoundQuestions(nextRound);
    setCurrentIndex(0);
    setScore(0);
    setCorrectAnswers(0);
    setLives(3);
    setSelectedIndex(null);
    setFeedback(null);
    setSpeedBonus(null);
    setShuffledOptions(shuffleChoices(nextRound[0]?.options ?? []));
    setGameState("playing");
    void playable.reload();
  };

  const depthRatio = (currentIndex + 1) / Math.max(roundQuestions.length, 1);
  const currentDepthMeters = Math.round(depthRatio * 500);
  const speedMultiplier =
    feedback === "correct" ? 4.8 : feedback === "wrong" ? 0.3 : 1.0;

  if (!playable.setId || !currentQ) {
    return <GameLoading error={playable.error} />;
  }

  if (gameState === "won" || gameState === "gameover") {
    return (
      <main className={cx(styles, "deep-game complete-deep")}>
        <ResultDialog
          eyebrow={`${game.name.toUpperCase()} · ${spanish ? (gameState === "won" ? "EXPEDICIÓN COMPLETA // PROFUNDIDAD 500 M" : "INTEGRIDAD DEL CASCO COMPROMETIDA") : gameState === "won" ? "EXPEDITION COMPLETE // DEPTH 500M REACHED" : "HULL INTEGRITY COMPROMISED"}`}
          title={
            spanish
              ? gameState === "won"
                ? "Descenso abisal completado."
                : "Misión terminada."
              : gameState === "won"
                ? "Abyssal descent complete."
                : "Mission terminated."
          }
          summary={
            spanish
              ? `Puntuación final: ${score} XP · Precisión: ${correctAnswers}/${roundQuestions.length} · Profundidad: ${currentDepthMeters} M · ${gameState === "won" ? "Bono: +20 XP" : "Sin bono"}`
              : `Final score: ${score} XP · Accuracy: ${correctAnswers}/${roundQuestions.length} · Depth: ${currentDepthMeters}M · ${gameState === "won" ? "Completion bonus: +20 XP" : "No bonus awarded"}`
          }
          onRestart={handleRestart}
        />
      </main>
    );
  }

  return (
    <main className={cx(styles, "deep-game", "min-h-screen!")}>
      <DeepSeaScene
        speedMultiplier={speedMultiplier}
        isDiving={gameState === "diving"}
        depthRatio={depthRatio}
        feedback={feedback}
      />

      {/* High-Tech Tactical Telemetry HUD */}
      <header className={cx(styles, "deep-hud")}>
        {/* Left Telemetry Cluster */}
        <div className={cx(styles, "deep-hud-cluster deep-hud-left")}>
          <div className={cx(styles, "deep-telemetry-badge")}>
            <span className={cx(styles, "telemetry-dot")} />
            <span>
              {spanish
                ? "EXPEDICIÓN // INMERSIÓN PROFUNDA"
                : "EXPEDITION // DEEP DIVE"}
            </span>
          </div>
          <div className={cx(styles, "deep-score-container")}>
            <span className={cx(styles, "telemetry-label")}>
              {spanish ? "PUNTOS" : "SCORE"}
            </span>
            <strong className={cx(styles, "deep-score-value")}>{score}</strong>
            <span className={cx(styles, "deep-score-unit")}>XP</span>
            {speedBonus && (
              <span className={cx(styles, "deep-speed-badge")}>
                +{speedBonus}{" "}
                {spanish ? "CLASIFICACIÓN RÁPIDA" : "RAPID CLASSIFICATION"}
              </span>
            )}
          </div>
        </div>

        {/* Right Hull Integrity Telemetry */}
        <div className={cx(styles, "deep-hud-cluster deep-hud-right")}>
          <div className={cx(styles, "deep-hull-header")}>
            <span className={cx(styles, "telemetry-label")}>
              {spanish ? "VIDAS DEL CASCO" : "HULL LIVES"}
            </span>
            <span className={cx(styles, "deep-hull-pct")}>{lives}/3</span>
          </div>
          <Lives count={lives} label="hull lives" />
        </div>
      </header>

      {/* Bathymetric Depth Gauge Rail */}
      <div className={cx(styles, "deep-depth")} aria-hidden="true">
        <span className={cx(styles, "depth-label top")}>
          {spanish ? "0 M // SUPERFICIE" : "0M // SURFACE"}
        </span>
        <div className={cx(styles, "depth-track")}>
          <div
            className={cx(styles, "depth-fill")}
            style={{ height: `${depthRatio * 100}%` }}
          />
          <div
            className={cx(styles, "depth-cursor")}
            style={{
              bottom: `${(1 - depthRatio) * 100}%`,
              transform: "translateY(50%)",
            }}
          >
            <span className={cx(styles, "cursor-reticle")} />
            <span className={cx(styles, "cursor-readout")}>
              {currentDepthMeters}M
            </span>
          </div>
        </div>
        <span className={cx(styles, "depth-label bottom")}>
          {spanish ? "500 M // ZONA ABISAL" : "500M // ABYSSAL ZONE"}
        </span>
      </div>

      {/* Question Telemetry Console & Choice Grid */}
      {(gameState === "playing" || gameState === "diving") && (
        <>
          {/* Target Classification Frame */}
          <section className={cx(styles, "deep-question")} aria-live="polite">
            <div className={cx(styles, "deep-question-telemetry-header")}>
              <span className={cx(styles, "deep-q-index")}>
                {spanish ? "PREGUNTA" : "QUESTION"}{" "}
                {String(currentIndex + 1).padStart(2, "0")} /{" "}
                {String(roundQuestions.length).padStart(2, "0")}
              </span>
              <span className={cx(styles, "deep-q-separator")}>{"//"}</span>
              <span className={cx(styles, "deep-q-mode")}>
                {level === "A1" || level === "A1+"
                  ? spanish
                    ? "DECODIFICA ESPAÑOL → INGLÉS"
                    : "SPANISH → ENGLISH DECODE"
                  : spanish
                    ? "CLASIFICACIÓN DE SINÓNIMOS"
                    : "SYNONYM MATRIX CLASSIFICATION"}
              </span>
            </div>
            <h1 className={cx(styles, "deep-q-prompt")}>{currentQ.prompt}</h1>
          </section>

          {/* Tactical Control Choices */}
          <div
            className={cx(styles, "deep-choices")}
            role="group"
            aria-label={
              spanish ? "Opciones de vocabulario" : "Vocabulary choices"
            }
          >
            {shuffledOptions.map((option, idx) => {
              const isSelected = selectedIndex === idx;
              const btnClass = cx(
                styles,
                "deep-choice-card",
                isSelected &&
                  (feedback === "correct" ? "is-correct" : "is-wrong"),
              );

              return (
                <button
                  key={idx}
                  className={btnClass}
                  onClick={() => handleSelectOption(idx)}
                  disabled={selectedIndex !== null}
                  style={{
                    cursor: selectedIndex === null ? "pointer" : "default",
                  }}
                  aria-pressed={isSelected}
                >
                  <span className={cx(styles, "deep-keycap")}>{idx + 1}</span>
                  <span className={cx(styles, "deep-choice-text")}>
                    {option.value}
                  </span>
                  <span className={cx(styles, "deep-choice-reticle")} />
                </button>
              );
            })}

            {feedback === "wrong" && (
              <button
                className={cx(styles, "deep-feedback-continue")}
                onClick={continueAfterWrong}
                autoFocus
              >
                <span>{spanish ? "CONTINUAR" : "CONTINUE"}</span>
                <b>{spanish ? "PRESIONA ENTER ↵" : "PRESS ENTER ↵"}</b>
              </button>
            )}
          </div>
        </>
      )}
    </main>
  );
}
