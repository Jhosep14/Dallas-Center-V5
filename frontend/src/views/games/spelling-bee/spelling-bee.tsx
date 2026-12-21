"use client";

import { GameLoading } from "@/views/games/components/GameLoading";

import { useCallback, useEffect, useMemo, useState } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import sharedStyles from "@/views/games/components/game-shell.module.css";
import { ResultDialog } from "@/views/games/components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "@/views/games/shared/playable";
import {
  useGameProgress,
  useRecordRoundOutcome,
} from "@/views/games/shared/progression-client";
import { shuffle } from "@/views/games/shared/randomize";
import type { VocabularyGame } from "@/views/games/shared/vocabulary/vocabulary.types";
import { spellingBeePuzzle, type SpellingBeePuzzle } from "./content";
import gameStyles from "./spelling-bee.module.css";

const styles = { ...sharedStyles, ...gameStyles };

interface SpellingBeeGameProps {
  game: VocabularyGame;
}
const ROUND_TIME_MS = 5 * 60 * 1000;

const entryFor = (word: string) => word.toUpperCase().replace(/[^A-Z]/g, "");

export function SpellingBeeGame({ game }: Readonly<SpellingBeeGameProps>) {
  const { locale } = useAccount();
  const spanish = locale === "es";
  const level = useGameLevel("spelling-bee");
  const [result, setResult] = useState<"complete" | "time" | null>(null);
  const progress = useGameProgress("spelling-bee", level);
  const block = progress.snapshot.block;
  const playable = usePlayableSet<SpellingBeePuzzle>(
    "spelling-bee",
    level,
    block,
    spellingBeePuzzle,
  );
  const puzzle = playable.content;
  const [currentWord, setCurrentWord] = useState("");
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [timeRemainingMs, setTimeRemainingMs] = useState(ROUND_TIME_MS);
  const [showWords, setShowWords] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const targetWords = useMemo(
    () =>
      puzzle.validWords.map((display) => ({
        display,
        entry: entryFor(display),
      })),
    [puzzle.validWords],
  );
  const activeHintIndex = Math.min(
    foundWords.length,
    Math.max(0, targetWords.length - 1),
  );
  const sourceLetters = useMemo(
    () => [
      ...new Set([...puzzle.outerLetters, puzzle.centerLetter].filter(Boolean)),
    ],
    [puzzle.centerLetter, puzzle.outerLetters],
  );
  const [allLetters, setAllLetters] = useState<string[]>([]);
  useRecordRoundOutcome(
    progress,
    "spelling-bee",
    level,
    playable.setId,
    result,
    foundWords.length,
    targetWords.length,
    playable.setCount || 8,
  );

  useEffect(() => {
    if (!playable.setId) return;
    const timeout = window.setTimeout(() => {
      setCurrentWord("");
      setFoundWords([]);
      setMessage(null);
      setScore(0);
      setTimeRemainingMs(ROUND_TIME_MS);
      setResult(null);
      setShowWords(false);
      setShowHints(false);
      setAllLetters(shuffle(sourceLetters));
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [playable.setId, puzzle.timeLimitSeconds, sourceLetters]);

  useEffect(() => {
    if (result || !playable.setId || !targetWords.length) return;
    const endsAt = performance.now() + ROUND_TIME_MS;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, endsAt - performance.now());
      setTimeRemainingMs(remaining);
      if (remaining <= 0) {
        window.clearInterval(timer);
        setResult("time");
      }
    }, 40);
    return () => window.clearInterval(timer);
  }, [playable.setId, result, targetWords.length]);

  const handleAddLetter = useCallback(
    (letter: string) => {
      if (result) return;
      setMessage(null);
      setCurrentWord((word) => word + letter);
    },
    [result],
  );

  const handleDelete = useCallback(() => {
    if (result) return;
    setMessage(null);
    setCurrentWord((word) => word.slice(0, -1));
  }, [result]);

  const handleSubmit = useCallback(() => {
    if (result) return;
    const word = entryFor(currentWord);
    const match = targetWords.find((target) => target.entry === word);
    if (!match && word.length < 4) {
      setMessage(
        spanish
          ? "Demasiado corta · salvo que sea una palabra de esta ronda"
          : "Too short · unless it is one of this round’s book words",
      );
      return;
    }
    if (!word.includes(puzzle.centerLetter)) {
      setMessage(
        spanish
          ? `Falta la letra central · ${puzzle.centerLetter}`
          : `Missing central letter · ${puzzle.centerLetter}`,
      );
      return;
    }
    if (foundWords.some((found) => entryFor(found) === word)) {
      setMessage(spanish ? "Ya la encontraste" : "Already found");
      return;
    }
    if (!match) {
      setMessage(
        spanish
          ? "Prueba una palabra de esta ronda"
          : "Try one of this round’s words",
      );
      return;
    }
    const nextWords = [...foundWords, match.display];
    setFoundWords(nextWords);
    setScore((value) => value + (word.length === 7 ? 15 : word.length));
    setMessage(
      spanish
        ? `Bien · ${nextWords.length} de ${targetWords.length}`
        : `Nice · ${nextWords.length} of ${targetWords.length}`,
    );
    setCurrentWord("");
    if (nextWords.length === targetWords.length) setResult("complete");
  }, [
    currentWord,
    foundWords,
    puzzle.centerLetter,
    result,
    spanish,
    targetWords,
  ]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Backspace") handleDelete();
      else if (event.key === "Enter") handleSubmit();
      else {
        const letter = event.key.toUpperCase();
        if (allLetters.includes(letter)) handleAddLetter(letter);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [allLetters, handleAddLetter, handleDelete, handleSubmit]);

  const restart = () => {
    setCurrentWord("");
    setFoundWords([]);
    setMessage(null);
    setScore(0);
    setTimeRemainingMs(ROUND_TIME_MS);
    setResult(null);
    setShowWords(false);
    setShowHints(false);
    void playable.reload();
  };
  const timerMinutes = String(Math.floor(timeRemainingMs / 60000)).padStart(
    2,
    "0",
  );
  const timerSeconds = String(
    Math.floor((timeRemainingMs % 60000) / 1000),
  ).padStart(2, "0");

  if (!playable.setId) return <GameLoading error={playable.error} />;

  return (
    <main className={cx(styles, "game-stage", gameStyles.stage)}>
      <header className={cx(styles, "bee-reference-header")}>
        <div>
          <div className={gameStyles.titleRow}>
            <h1 className="text-[clamp(34px,3.6vw,48px)] font-black leading-[.9] tracking-[-.075em] text-[#111]">
              {game.name}
            </h1>
          </div>
        </div>
        <div
          className={cx(styles, "bee-round-timer")}
          aria-label={
            spanish
              ? `${timerMinutes} minutos y ${timerSeconds} segundos restantes`
              : `${timerMinutes} minutes, ${timerSeconds} seconds remaining`
          }
        >
          <span className={cx(styles, "bee-round-kicker")}>
            {spanish ? "TIEMPO RESTANTE" : "TIME REMAINING"}
          </span>
          <div className={cx(styles, "bee-round-units")}>
            <div className={cx(styles, "bee-round-unit")}>
              <strong>{timerMinutes}</strong>
              <span>{spanish ? "MINUTOS" : "MINUTES"}</span>
            </div>
            <div className={cx(styles, "bee-round-unit")}>
              <strong>{timerSeconds}</strong>
              <span>{spanish ? "SEGUNDOS" : "SECONDS"}</span>
            </div>
          </div>
        </div>
      </header>
      <section
        className={cx(styles, "bee-reference-progress")}
        aria-label={spanish ? "Progreso del puzzle" : "Puzzle progress"}
      >
        <strong className="text-base font-bold leading-none">{level}</strong>
        <span className={gameStyles.scoreBadge}>{foundWords.length}</span>
        <div
          className="flex items-center gap-[clamp(12px,2.4vw,28px)] max-[520px]:gap-2"
          aria-hidden="true"
        >
          {Array.from({ length: 8 }, (_, index) => (
            <i
              className={`size-2.5 rounded-full bg-[#ededed] ${index < foundWords.length ? "bg-[#f7d515]" : ""} max-[520px]:size-2`}
              key={index}
            />
          ))}
        </div>
        <small className="text-[11px] tracking-[.08em] text-[#666] max-[820px]:col-span-full">
          {spanish ? "BLOQUE" : "BLOCK"} {block} · {playable.setCount || 0}{" "}
          {spanish ? "SERIES" : "SETS"}
        </small>
      </section>
      <section className={cx(styles, "bee-layout")}>
        <div className={cx(styles, "bee-left")}>
          <div className={cx(styles, "bee-prompt-label")}>
            {spanish ? "Escribe o haz clic" : "Type or click"}
          </div>
          <div className={gameStyles.currentWord} aria-live="polite">
            {currentWord || (
              <span className="text-base tracking-[.08em] text-[#8b8b86]">
                {spanish ? "ESCRIBE O HAZ CLIC" : "TYPE OR CLICK"}
              </span>
            )}
            {currentWord && (
              <i className={cx(styles, "bee-word-cursor")} aria-hidden="true" />
            )}
          </div>
          <p className={gameStyles.feedback} aria-live="polite">
            {message ??
              (spanish
                ? `Letra central · ${puzzle.centerLetter} · ${foundWords.length}/${targetWords.length} palabras`
                : `Central letter · ${puzzle.centerLetter} · ${foundWords.length}/${targetWords.length} words`)}
          </p>
          <button
            className={cx(styles, "bee-hints-toggle", showHints && "is-active")}
            onClick={() => setShowHints((visible) => !visible)}
            aria-expanded={showHints}
          >
            {spanish
              ? showHints
                ? "OCULTAR PISTAS"
                : "PISTAS"
              : showHints
                ? "HIDE HINTS"
                : "HINTS"}
          </button>
          {showHints && (
            <div className={cx(styles, "bee-hints")} role="status">
              <strong>
                {spanish ? "DEFINICIÓN · PISTA" : "WORD DEFINITION · HINT"}{" "}
                {activeHintIndex + 1}
              </strong>
              <p>
                {puzzle.wordHints?.[activeHintIndex] ??
                  (spanish
                    ? "Encuentra la siguiente palabra con las letras mostradas."
                    : "Find the next word from the letters shown.")}
              </p>
            </div>
          )}
          <div
            className={cx(
              styles,
              "honeycomb",
              allLetters.length > 7 && "honeycomb--expanded",
            )}
            aria-label={
              spanish ? "Letras de Spelling Bee" : "Spelling Bee letters"
            }
          >
            {allLetters
              .filter((l) => l !== puzzle.centerLetter)
              .map((letter, index) => (
                <button
                  key={letter}
                  className={cx(
                    styles,
                    "honeycomb-letter",
                    `honeycomb-outer-${index + 1}`,
                  )}
                  onClick={() => handleAddLetter(letter)}
                  aria-label={`${spanish ? "Agregar" : "Add"} ${letter}`}
                >
                  {letter}
                </button>
              ))}
            <button
              key={puzzle.centerLetter}
              className={cx(styles, "honeycomb-letter is-center")}
              onClick={() => handleAddLetter(puzzle.centerLetter)}
              aria-label={`${spanish ? "Agregar" : "Add"} ${puzzle.centerLetter}`}
            >
              {puzzle.centerLetter}
            </button>
          </div>
          <div className={cx(styles, "bee-actions")}>
            <button className={cx(styles, "bee-action")} onClick={handleDelete}>
              {spanish ? "BORRAR" : "DELETE"}
            </button>
            <button
              className={cx(styles, "bee-action bee-action--shuffle")}
              onClick={() => setAllLetters((letters) => shuffle(letters))}
              aria-label={spanish ? "Mezclar letras" : "Shuffle letters"}
            >
              ↻
            </button>
            <button
              className={cx(styles, "bee-action bee-action--submit")}
              onClick={handleSubmit}
            >
              {spanish ? "ENVIAR" : "ENTER"} <span aria-hidden="true">↗</span>
            </button>
          </div>
        </div>
        <aside className={cx(styles, "bee-right")}>
          <div className={cx(styles, "bee-found-head")}>
            <strong>
              {spanish
                ? `Encontraste ${foundWords.length} palabras`
                : `You have found ${foundWords.length} words`}
            </strong>
            <span>
              {score} {spanish ? "PTS" : "PTS"}
            </span>
          </div>
          <div className={cx(styles, "bee-found")}>
            {foundWords.length ? (
              <ul className={cx(styles, "bee-found-list")}>
                {foundWords.map((word) => (
                  <li key={word}>{word}</li>
                ))}
              </ul>
            ) : (
              <p className={cx(styles, "bee-found-empty")}>
                {spanish
                  ? "Encuentra las tres palabras seleccionadas para esta ronda."
                  : "Find the three words selected for this round."}
              </p>
            )}
          </div>
        </aside>
      </section>
      {result && (
        <ResultDialog
          eyebrow={
            spanish
              ? result === "complete"
                ? "RONDA COMPLETADA"
                : "SE ACABÓ EL TIEMPO"
              : result === "complete"
                ? "ROUND COMPLETE"
                : "TIME IS UP"
          }
          title={
            spanish
              ? result === "complete"
                ? "Encontraste tres palabras."
                : "Tus cinco minutos terminaron."
              : result === "complete"
                ? "Three words found."
                : "Your five minutes are over."
          }
          summary={
            spanish
              ? `${foundWords.length} de ${targetWords.length} palabras · ${score} puntos.`
              : `${foundWords.length} of ${targetWords.length} words found · ${score} points.`
          }
          onRestart={restart}
        >
          {result === "time" && !showWords && (
            <button
              className={gameStyles.revealButton}
              onClick={() => setShowWords(true)}
            >
              {spanish ? "VER PALABRAS FALTANTES" : "SEE THE MISSING WORDS"}
            </button>
          )}
          {(showWords || result === "complete") && (
            <ul className={cx(styles, "bee-missing-words")}>
              {targetWords.map((word) => (
                <li
                  className={
                    foundWords.includes(word.display)
                      ? styles["is-found"]
                      : undefined
                  }
                  key={word.entry}
                >
                  {word.display}
                  {foundWords.includes(word.display)
                    ? " ✓"
                    : spanish
                      ? " · falta"
                      : " · missing"}
                </li>
              ))}
            </ul>
          )}
        </ResultDialog>
      )}
    </main>
  );
}
