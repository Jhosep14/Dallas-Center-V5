"use client";

import { GameLoading } from "@/views/games/components/GameLoading";
/* eslint-disable react-hooks/set-state-in-effect */

import { useCallback, useEffect, useState } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import sharedStyles from "@/views/games/components/game-shell.module.css";
import {
  Lives,
  ResultDialog,
  ScoreLabel,
} from "@/views/games/components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "@/views/games/shared/playable";
import { orderWithinProgression } from "@/views/games/shared/progression";
import {
  useGameProgress,
  useRecordRoundOutcome,
} from "@/views/games/shared/progression-client";
import type { VocabularyGame } from "@/views/games/shared/vocabulary/vocabulary.types";
import { syntaxSentences } from "./content";
import { GrammarTopicDialog } from "./GrammarTopicDialog";
import gameStyles from "./the-grammar.module.css";

const styles = { ...sharedStyles, ...gameStyles };

type GrammarPlayableContent = {
  sentences: typeof syntaxSentences;
  timerSeconds?: number;
  grammarTopic?: string;
  unitTopic?: string;
};

function SentenceWithCorrection({
  sentence,
  showCorrection,
}: Readonly<{
  sentence: (typeof syntaxSentences)[number];
  showCorrection: boolean;
}>) {
  if (
    !showCorrection ||
    sentence.isValid ||
    !sentence.errorText ||
    !sentence.correction
  )
    return <>{sentence.sentence}</>;
  const [before, after] = sentence.sentence.split(sentence.errorText);
  return (
    <>
      {before}
      <span className={cx(styles, "syntax-error-token")}>
        {sentence.errorText}
      </span>
      <span className={cx(styles, "syntax-correction-token")}>
        {sentence.correction}
      </span>
      {after}
    </>
  );
}

export function SyntaxGame({
  game: _game,
}: Readonly<{ game: VocabularyGame }>) {
  void _game;
  const { locale } = useAccount();
  const spanish = locale === "es";
  const level = useGameLevel("the-grammar");
  const progress = useGameProgress("the-grammar", level);
  const block = progress.snapshot.block;
  const fallbackSet: GrammarPlayableContent = {
    sentences: syntaxSentences.slice(0, 10),
    timerSeconds: 60,
    grammarTopic: syntaxSentences[0]?.grammarTopic ?? "Grammar review",
  };
  const playable = usePlayableSet<GrammarPlayableContent>(
    "the-grammar",
    level,
    block,
    fallbackSet,
  );
  const sentences = playable.content.sentences?.length
    ? playable.content.sentences
    : syntaxSentences;
  const [timeLeft, setTimeLeft] = useState(60);
  const [index, setIndex] = useState(0);
  const [sentenceOrder, setSentenceOrder] = useState(() =>
    orderWithinProgression(syntaxSentences.slice(0, 10), 1),
  );
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [correctAnswers, setCorrectAnswers] = useState(0);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const [choice, setChoice] = useState<"error" | "valid" | null>(null);
  const [state, setState] = useState<"playing" | "complete" | "gameover">(
    "playing",
  );
  const [showTopicIntro, setShowTopicIntro] = useState(true);
  const dismissTopicIntro = useCallback(() => setShowTopicIntro(false), []);
  const sentence =
    sentences[sentenceOrder[index % sentenceOrder.length]] ?? sentences[0];
  const grammarTopic =
    playable.content.grammarTopic ?? sentence?.grammarTopic ?? "Grammar review";
  const clock = `${Math.floor(timeLeft / 60)}:${String(timeLeft % 60).padStart(2, "0")}`;
  useRecordRoundOutcome(
    progress,
    "the-grammar",
    level,
    playable.setId,
    state === "playing" ? null : state,
    correctAnswers,
    sentenceOrder.length,
    playable.setCount || 8,
  );

  useEffect(() => {
    const next = orderWithinProgression(sentences, block)
      .slice(0, 10)
      .sort(() => Math.random() - 0.5);
    setSentenceOrder(next);
    setIndex(0);
    setTimeLeft(playable.content.timerSeconds ?? 60);
    setScore(0);
    setLives(3);
    setCorrectAnswers(0);
    setFeedback(null);
    setChoice(null);
    setState("playing");
    setShowTopicIntro(true);
  }, [block, playable.content, sentences]);

  useEffect(() => {
    if (state !== "playing" || feedback || showTopicIntro) return;
    const interval = window.setInterval(
      () =>
        setTimeLeft((value) => {
          if (value <= 1) {
            window.clearInterval(interval);
            setState("complete");
            return 0;
          }
          return value - 1;
        }),
      1000,
    );
    return () => window.clearInterval(interval);
  }, [feedback, showTopicIntro, state]);
  useEffect(() => {
    if (feedback !== "correct") return;
    const timeout = window.setTimeout(() => {
      setFeedback(null);
      setChoice(null);
      if (index + 1 >= sentenceOrder.length) setState("complete");
      else setIndex((value) => value + 1);
    }, 450);
    return () => window.clearTimeout(timeout);
  }, [feedback, index, sentenceOrder.length]);

  const continueAfterFeedback = () => {
    if (!feedback) return;
    setFeedback(null);
    setChoice(null);
    if (feedback === "wrong" && lives <= 0) setState("gameover");
    else if (index + 1 >= sentenceOrder.length) setState("complete");
    else setIndex((value) => value + 1);
  };
  const choose = (valid: boolean) => {
    if (showTopicIntro || feedback || state !== "playing" || !sentence) return;
    const correct = valid === sentence.isValid;
    setChoice(valid ? "valid" : "error");
    setFeedback(correct ? "correct" : "wrong");
    if (correct) {
      setScore((value) => value + 100);
      setCorrectAnswers((value) => value + 1);
    } else setLives((value) => value - 1);
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") choose(false);
      if (event.key === "ArrowRight") choose(true);
      if (event.key === "Enter") choose(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const restart = () => {
    setTimeLeft(playable.content.timerSeconds ?? 60);
    setSentenceOrder(
      orderWithinProgression(sentences, block)
        .slice(0, 10)
        .sort(() => Math.random() - 0.5),
    );
    setIndex(0);
    setScore(0);
    setLives(3);
    setCorrectAnswers(0);
    setFeedback(null);
    setChoice(null);
    setShowTopicIntro(true);
    setState("playing");
    void playable.reload();
  };

  if (!playable.setId || !sentence)
    return <GameLoading error={playable.error} />;
  if (state !== "playing")
    return (
      <main className={cx(styles, "game-stage", "syntax-result-stage", state)}>
        <ResultDialog
          eyebrow={
            spanish ? "LA GRAMÁTICA · UN MINUTO" : "THE GRAMMAR · ONE MINUTE"
          }
          title={
            spanish
              ? state === "complete"
                ? "Tiempo bien aprovechado."
                : "Reinicia la oración."
              : state === "complete"
                ? "Time well spent."
                : "Reset the sentence."
          }
          summary={
            spanish
              ? `${score} puntos · ${state === "complete" ? "+20 XP por completar" : "Intenta la escena de nuevo."}`
              : `${score} points · ${state === "complete" ? "+20 XP completion bonus" : "Try the scene again."}`
          }
          onRestart={restart}
        />
      </main>
    );
  return (
    <main
      className={cx(
        styles,
        "game-stage",
        "syntax-stage",
        feedback && `feedback-${feedback}`,
        choice && `selection-${choice}`,
      )}
    >
      <div className={cx(styles, "syntax-sky")} aria-hidden="true" />
      <header className={cx(styles, "syntax-top")}>
        <ScoreLabel score={score} prefix="POINTS" />
        <Lives count={lives} />
        <span className={cx(styles, "syntax-timer")}>
          <i>
            {spanish ? "BLOQUE" : "BLOCK"} {block} · {playable.setCount || 8}{" "}
            {spanish ? "SERIES · TIEMPO" : "SETS · TIME"}
          </i>
          {clock}
        </span>
      </header>
      <section className={cx(styles, "syntax-sentence")}>
        <span className={cx(styles, "syntax-round")}>
          {spanish ? "ORACIÓN" : "SENTENCE"} {index + 1} /{" "}
          {sentenceOrder.length}
        </span>
        <p>
          <SentenceWithCorrection
            sentence={sentence}
            showCorrection={feedback === "wrong"}
          />
        </p>
        {feedback === "wrong" && (
          <div className={cx(styles, "syntax-feedback", "wrong")}>
            <strong>
              {spanish
                ? sentence.isValid
                  ? "LA ORACIÓN ES VÁLIDA"
                  : "LA ORACIÓN TIENE UN ERROR"
                : sentence.isValid
                  ? "SENTENCE IS VALID"
                  : "SENTENCE HAS AN ERROR"}
            </strong>
            {!sentence.isValid && (
              <span>
                <b>{spanish ? "CORRECCIÓN:" : "CORRECTION:"}</b>{" "}
                {sentence.errorText} → {sentence.correction}
              </span>
            )}
            <p>
              {sentence.explanation ??
                (spanish
                  ? "Lee la oración de nuevo y revisa la regla gramatical antes de continuar."
                  : "Read the sentence again and check the grammar rule before continuing.")}
            </p>
          </div>
        )}
      </section>
      <div className={cx(styles, "syntax-controls")}>
        <button
          onClick={() => choose(false)}
          disabled={showTopicIntro || feedback !== null}
        >
          <b>×</b> ERROR
        </button>
        <button
          onClick={() => choose(true)}
          disabled={showTopicIntro || feedback !== null}
        >
          <b>✓</b> {spanish ? "VÁLIDA" : "VALID"}
        </button>
        {feedback === "wrong" && (
          <button
            className={cx(styles, "syntax-continue")}
            onClick={continueAfterFeedback}
          >
            {spanish ? "CONTINUAR" : "CONTINUE"} <b>→</b>
          </button>
        )}
      </div>
      {showTopicIntro && (
        <GrammarTopicDialog
          level={level}
          topic={grammarTopic}
          unitTopic={playable.content.unitTopic}
          onDismiss={dismissTopicIntro}
        />
      )}
    </main>
  );
}
