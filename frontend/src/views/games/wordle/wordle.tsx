"use client";

import { GameLoading } from "@/views/games/components/GameLoading";

import { useEffect, useMemo, useState } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import sharedStyles from "@/views/games/components/game-shell.module.css";
import { ResultActions } from "@/views/games/components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "@/views/games/shared/playable";
import {
  useGameProgress,
  useRecordRoundOutcome,
} from "@/views/games/shared/progression-client";
import type { VocabularyGame } from "@/views/games/shared/vocabulary/vocabulary.types";
import { wordlePuzzles, type WordlePuzzle } from "./content";
import gameStyles from "./wordle.module.css";

const styles = { ...sharedStyles, ...gameStyles };

type TileState = "correct" | "present" | "absent" | "empty";
const keyRows = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["ENTER", "Z", "X", "C", "V", "B", "N", "M", "DELETE"],
];
const confettiColors = ["#e6c94f", "#4ea5c7", "#e86b3c", "#b7d438", "#f4f0e9"];
const confettiPieces = Array.from({ length: 54 }, (_, index) => ({
  left: `${(index * 37) % 97}%`,
  delay: `${(index % 9) * 0.11}s`,
  duration: `${2.2 + (index % 5) * 0.22}s`,
  rotation: `${(index * 47) % 360}deg`,
  color: confettiColors[index % confettiColors.length],
}));

function scoreGuess(guess: string, target: string): TileState[] {
  const states: TileState[] = Array(target.length).fill("absent");
  const remaining = target.split("");
  guess.split("").forEach((letter, index) => {
    if (letter === target[index]) {
      states[index] = "correct";
      remaining[index] = "";
    }
  });
  guess.split("").forEach((letter, index) => {
    if (states[index] === "correct") return;
    const match = remaining.indexOf(letter);
    if (match >= 0) {
      states[index] = "present";
      remaining[match] = "";
    }
  });
  return states;
}

export function WordleGame({
  game: _game,
}: Readonly<{ game: VocabularyGame }>) {
  void _game;
  const { locale } = useAccount();
  const spanish = locale === "es";
  const level = useGameLevel("wordle");
  const [result, setResult] = useState<"won" | "lost" | null>(null);
  const progress = useGameProgress("wordle", level);
  const block = progress.snapshot.block;
  const fallbackPuzzle: WordlePuzzle = wordlePuzzles[0] ?? {
    targetWord: "",
    wordLength: 0,
    maxGuesses: 6,
    hints: ["", "", ""],
  };
  const playable = usePlayableSet<WordlePuzzle>(
    "wordle",
    level,
    block,
    fallbackPuzzle,
  );
  const puzzle = playable.content;
  const target = puzzle.targetWord;
  const [current, setCurrent] = useState("");
  const [guesses, setGuesses] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [showHelp, setShowHelp] = useState(true);
  const [showHint, setShowHint] = useState(false);
  useRecordRoundOutcome(
    progress,
    "wordle",
    level,
    playable.setId,
    result,
    result === "won" ? 1 : 0,
    1,
    playable.setCount || 8,
  );

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setCurrent("");
      setGuesses([]);
      setMessage("");
      setResult(null);
      setShowHint(false);
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [playable.setId]);

  const keyStates = useMemo(() => {
    const map = new Map<string, TileState>();
    guesses.forEach((guess) =>
      scoreGuess(guess, target).forEach((state, index) => {
        const letter = guess[index];
        const previous = map.get(letter);
        if (
          state === "correct" ||
          (state === "present" && previous !== "correct")
        )
          map.set(letter, state);
        else if (!previous) map.set(letter, state);
      }),
    );
    return map;
  }, [guesses, target]);

  const submit = () => {
    if (current.length !== target.length || result) {
      if (current.length !== target.length)
        setMessage(
          spanish
            ? `Ingresa una palabra de ${target.length} letras.`
            : `Enter a ${target.length}-letter word.`,
        );
      return;
    }
    const next = [...guesses, current];
    setGuesses(next);
    setCurrent("");
    if (current === target) {
      setMessage(spanish ? "La encontraste." : "You found it.");
      setResult("won");
    } else if (next.length >= puzzle.maxGuesses) {
      setMessage(
        spanish ? `La palabra era ${target}.` : `The word was ${target}.`,
      );
      setResult("lost");
    } else setMessage("");
  };
  const press = (key: string) => {
    if (showHelp) return;
    if (key === "ENTER") submit();
    else if (key === "DELETE") setCurrent((value) => value.slice(0, -1));
    else if (current.length < target.length && !result)
      setCurrent((value) => value + key);
  };
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Enter") press("ENTER");
      else if (event.key === "Backspace") press("DELETE");
      else if (/^[a-zA-Z]$/.test(event.key)) press(event.key.toUpperCase());
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  const restart = () => {
    setCurrent("");
    setGuesses([]);
    setMessage("");
    setResult(null);
    setShowHelp(false);
    setShowHint(false);
    void playable.reload();
  };

  if (!playable.setId || !target) return <GameLoading error={playable.error} />;

  return (
    <main className={cx(styles, "game-stage", gameStyles.stage)}>
      <header className={gameStyles.gameHeader}>
        <span>
          {spanish ? "BLOQUE" : "BLOCK"} {block} · {playable.setCount || 8}{" "}
          {spanish ? "SERIES" : "SETS"}
        </span>
        <h1 className="text-center text-[26px] font-bold leading-none tracking-[.06em]">
          WORDLE
        </h1>
        <button
          className={gameStyles.helpButton}
          onClick={() => setShowHelp(true)}
          aria-label={spanish ? "Cómo jugar" : "How to play"}
        >
          ?
        </button>
      </header>
      <div className={gameStyles.hintBar}>
        <span className={gameStyles.hintTag}>{puzzle.hints[0]}</span>
        <button
          className={gameStyles.hintButton}
          onClick={() => setShowHint((visible) => !visible)}
          aria-expanded={showHint}
        >
          {spanish
            ? showHint
              ? "OCULTAR PISTA"
              : "PISTA"
            : showHint
              ? "HIDE HINT"
              : "HINT"}
        </button>
      </div>
      {showHint && (
        <div className={gameStyles.hintPanel} role="status">
          <span className="text-[9px] tracking-[.16em] text-[#e6c94f]">
            {spanish ? "PISTA" : "HINT"}
          </span>
          <strong className="font-medium">
            {puzzle.semanticHint ??
              (spanish
                ? "Piensa en una palabra relacionada con el tema."
                : "Think of a word connected with the topic.")}
          </strong>
        </div>
      )}
      <p
        className="min-h-[22px] text-center text-xs leading-none text-[#e9ca58]"
        aria-live="polite"
      >
        {message}
      </p>
      <section
        className={gameStyles.board}
        style={{ "--word-length": target.length } as React.CSSProperties}
        aria-label={spanish ? "Tablero de Wordle" : "Wordle board"}
      >
        {Array.from({ length: puzzle.maxGuesses }, (_, row) => {
          const guess = guesses[row] ?? (row === guesses.length ? current : "");
          const states =
            row < guesses.length ? scoreGuess(guesses[row], target) : [];
          return (
            <div
              className="grid grid-cols-[repeat(var(--word-length),1fr)] gap-[5px]"
              key={row}
            >
              {Array.from({ length: target.length }, (_, index) => (
                <div
                  className={cx(
                    styles,
                    "wordle-tile",
                    guess[index] && "is-filled",
                    states[index] && `is-${states[index]}`,
                    states[index] && "is-reveal",
                  )}
                  key={index}
                >
                  {guess[index] ?? ""}
                </div>
              ))}
            </div>
          );
        })}
      </section>
      <section
        className="mx-auto grid w-full max-w-[520px] gap-[5px]"
        aria-label={spanish ? "Teclado" : "Keyboard"}
      >
        {keyRows.map((row) => (
          <div
            className="flex justify-center gap-[5px] max-[420px]:gap-[3px]"
            key={row.join("")}
          >
            {row.map((key) => (
              <button
                aria-label={
                  key === "DELETE"
                    ? spanish
                      ? "Borrar letra"
                      : "Delete letter"
                    : key === "ENTER"
                      ? spanish
                        ? "Enviar intento"
                        : "Enter guess"
                      : key
                }
                className={cx(
                  styles,
                  "wordle-key",
                  key.length > 1 && "wordle-key--wide",
                  key === "DELETE" && "wordle-key--delete",
                  key === "ENTER" && "wordle-key--enter",
                  keyStates.get(key) && `is-${keyStates.get(key)}`,
                )}
                key={key}
                onClick={() => press(key)}
              >
                {spanish
                  ? key === "DELETE"
                    ? "BORRAR"
                    : key === "ENTER"
                      ? "ENVIAR"
                      : key
                  : key}
              </button>
            ))}
          </div>
        ))}
      </section>
      {showHelp && !result && (
        <div
          className={cx(styles, "wordle-modal wordle-instructions")}
          role="dialog"
          aria-modal="true"
          aria-labelledby="wordle-how-title"
        >
          <div
            className={cx(styles, "wordle-modal-card wordle-instructions-card")}
          >
            <h2 id="wordle-how-title">
              {spanish ? "Cómo jugar" : "How to play"}
            </h2>
            <p>
              {spanish
                ? "Adivina la palabra oculta en seis intentos. Cada fila te da una pista."
                : "Guess the hidden word in six tries. Each row gives you a clue."}
            </p>
            <div className={cx(styles, "wordle-instruction-examples")}>
              <strong>{spanish ? "Ejemplos" : "Examples"}</strong>
              <div>
                <span className={cx(styles, "is-exact")}>W</span>
                <span>O</span>
                <span>R</span>
                <span>D</span>
                <span>Y</span>
                <p>
                  {spanish ? (
                    <>
                      <b>W</b> está en la palabra y en el lugar correcto.
                    </>
                  ) : (
                    <>
                      <b>W</b> is in the word and in the correct spot.
                    </>
                  )}
                </p>
              </div>
              <div>
                <span>L</span>
                <span className={cx(styles, "is-present")}>I</span>
                <span>G</span>
                <span>H</span>
                <span>T</span>
                <p>
                  {spanish ? (
                    <>
                      <b>I</b> está en la palabra, pero en el lugar equivocado.
                    </>
                  ) : (
                    <>
                      <b>I</b> is in the word but in the wrong spot.
                    </>
                  )}
                </p>
              </div>
              <div>
                <span>R</span>
                <span>O</span>
                <span>G</span>
                <span className={cx(styles, "is-absent")}>U</span>
                <span>E</span>
                <p>
                  {spanish ? (
                    <>
                      <b>U</b> no aparece en la palabra.
                    </>
                  ) : (
                    <>
                      <b>U</b> is not in the word in any spot.
                    </>
                  )}
                </p>
              </div>
            </div>
            <button
              className={cx(styles, "wordle-instructions-start")}
              onClick={() => setShowHelp(false)}
            >
              {spanish ? "INICIAR JUEGO" : "START GAME"}
            </button>
          </div>
        </div>
      )}
      {result && (
        <section
          className={cx(
            styles,
            "wordle-celebration",
            `wordle-celebration--${result}`,
          )}
          role="dialog"
          aria-modal="true"
          aria-labelledby="wordle-result-title"
          aria-live="polite"
        >
          {result === "won" && (
            <div className={cx(styles, "wordle-confetti")} aria-hidden="true">
              {confettiPieces.map((piece, index) => (
                <i
                  key={index}
                  style={
                    {
                      "--confetti-left": piece.left,
                      "--confetti-delay": piece.delay,
                      "--confetti-duration": piece.duration,
                      "--confetti-rotation": piece.rotation,
                      "--confetti-color": piece.color,
                    } as React.CSSProperties
                  }
                />
              ))}
            </div>
          )}
          <div className={cx(styles, "wordle-celebration-copy")}>
            <span>
              {spanish
                ? result === "won"
                  ? "PUZZLE RESUELTO"
                  : "PUZZLE COMPLETADO"
                : result === "won"
                  ? "PUZZLE SOLVED"
                  : "PUZZLE COMPLETE"}
            </span>
            <h2 id="wordle-result-title">
              {spanish
                ? result === "won"
                  ? "Bien jugado."
                  : `La palabra era ${target}.`
                : result === "won"
                  ? "Well played."
                  : `The word was ${target}.`}
            </h2>
            <p>
              {spanish
                ? result === "won"
                  ? `Encontraste ${target} en ${guesses.length} ${guesses.length === 1 ? "intento" : "intentos"}.`
                  : "Revisa las pistas e intenta otra serie."
                : result === "won"
                  ? `You found ${target} in ${guesses.length} ${guesses.length === 1 ? "try" : "tries"}.`
                  : "Review the hints and try a different set."}
            </p>
            <ResultActions onRestart={restart} />
          </div>
        </section>
      )}
    </main>
  );
}
