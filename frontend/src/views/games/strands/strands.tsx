"use client";

import { GameLoading } from "@/views/games/components/GameLoading";

import { ArrowRight, CircleHelp, Lightbulb, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import sharedStyles from "@/views/games/components/game-shell.module.css";
import { ResultDialog } from "@/views/games/components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "@/views/games/shared/playable";
import {
  useGameProgress,
  useRecordRoundOutcome,
} from "@/views/games/shared/progression-client";
import type { VocabularyGame } from "@/views/games/shared/vocabulary/vocabulary.types";
import { strandsPuzzle, type StrandsWord } from "./content";
import gameStyles from "./strands.module.css";

const styles = { ...sharedStyles, ...gameStyles };

type Coord = [number, number];
const same = (a: Coord, b: Coord) => a[0] === b[0] && a[1] === b[1];
const adjacent = (a: Coord, b: Coord) =>
  Math.abs(a[0] - b[0]) <= 1 && Math.abs(a[1] - b[1]) <= 1;
const samePath = (first: Coord[], second: Coord[]) =>
  first.length === second.length &&
  first.every((coord, index) => same(coord, second[index]));
const matchesStoredPath = (word: StrandsWord, path: Coord[]) =>
  samePath(word.coords, path) || samePath([...word.coords].reverse(), path);
const pathPoints = (path: Coord[]) =>
  path
    .map(([row, col]) => `${(col + 0.5) * 100},${(row + 0.5) * 100}`)
    .join(" ");

export function StrandsGame({
  game: _game,
}: Readonly<{ game: VocabularyGame }>) {
  void _game;
  const { locale } = useAccount();
  const spanish = locale === "es";
  const level = useGameLevel("strands");
  const progress = useGameProgress("strands", level);
  const block = progress.snapshot.block;
  const playable = usePlayableSet<typeof strandsPuzzle>(
    "strands",
    level,
    block,
    strandsPuzzle,
  );
  const puzzle = playable.content;
  const [selected, setSelected] = useState<Coord[]>([]);
  const [solved, setSolved] = useState<StrandsWord[]>([]);
  const [hintedWords, setHintedWords] = useState<string[]>([]);
  const [message, setMessage] = useState(
    spanish
      ? "Arrastra por letras contiguas para encontrar una palabra temática o el spangram."
      : "Drag through touching letters to find a theme word or the spangram.",
  );
  const [tutorial, setTutorial] = useState(true);
  const [tutorialStep, setTutorialStep] = useState(0);
  const selectedRef = useRef<Coord[]>([]);
  const pointerId = useRef<number | null>(null);
  const tutorialDialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setSolved([]);
      setSelected([]);
      setHintedWords([]);
      selectedRef.current = [];
      pointerId.current = null;
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [playable.setId]);

  const hasWon =
    puzzle.themeWords.length > 0 && solved.length === puzzle.themeWords.length;
  useEffect(() => {
    const dialog = tutorialDialog.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [tutorial, playable.setId, hasWon]);
  const hintableWords = useMemo(
    () => puzzle.themeWords.filter((word) => !word.isSpangram),
    [puzzle.themeWords],
  );
  const solvedThemeCount = solved.filter((word) => !word.isSpangram).length;
  const unlockedHintCount = Math.min(
    hintableWords.length,
    solvedThemeCount + 1,
  );
  const nextHintWord = hintableWords.find(
    (word) =>
      !hintedWords.includes(word.word) &&
      !solved.some((item) => item.word === word.word),
  );
  const revealedHints = hintedWords.flatMap((hintedWord) => {
    const match = hintableWords.find((item) => item.word === hintedWord);
    return match ? [match] : [];
  });
  useRecordRoundOutcome(
    progress,
    "strands",
    level,
    playable.setId,
    hasWon ? "won" : null,
    hasWon ? puzzle.themeWords.length : 0,
    puzzle.themeWords.length,
    playable.setCount || 8,
  );

  const restart = () => {
    setSolved([]);
    setSelected([]);
    setHintedWords([]);
    setMessage(
      spanish
        ? "Arrastra por letras contiguas para encontrar una palabra temática o el spangram."
        : "Drag through touching letters to find a theme word or the spangram.",
    );
    setTutorial(false);
    selectedRef.current = [];
    pointerId.current = null;
    void playable.reload();
  };

  const wordFor = (path: Coord[]) =>
    path
      .map(([row, col]) => puzzle.grid[row][col])
      .join("")
      .toUpperCase();
  const solvedCoords = useMemo(
    () =>
      new Set(
        solved.flatMap((word) => word.coords.map(([r, c]) => `${r}-${c}`)),
      ),
    [solved],
  );
  const spangramCoords = useMemo(
    () =>
      new Set(
        solved
          .filter((word) => word.isSpangram)
          .flatMap((word) => word.coords.map(([r, c]) => `${r}-${c}`)),
      ),
    [solved],
  );
  const setPath = (path: Coord[]) => {
    selectedRef.current = path;
    setSelected(path);
  };
  const pointerCoord = (
    event: PointerEvent<HTMLDivElement>,
    nearCenter = false,
  ): Coord | null => {
    const bounds = event.currentTarget.getBoundingClientRect();
    const x =
      ((event.clientX - bounds.left) * puzzle.grid[0].length) / bounds.width;
    const y =
      ((event.clientY - bounds.top) * puzzle.grid.length) / bounds.height;
    const cell: Coord = [Math.floor(y), Math.floor(x)];
    if (
      !puzzle.grid[cell[0]]?.[cell[1]] ||
      solvedCoords.has(`${cell[0]}-${cell[1]}`)
    )
      return null;
    if (nearCenter && Math.hypot(x - cell[1] - 0.5, y - cell[0] - 0.5) > 0.46)
      return null;
    return cell;
  };
  const begin = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || pointerId.current !== null) return;
    const coord = pointerCoord(event);
    if (!coord) return;
    pointerId.current = event.pointerId;
    event.currentTarget.setPointerCapture(event.pointerId);
    setPath([coord]);
  };
  const extend = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return;
    const coord = pointerCoord(event, true);
    const path = selectedRef.current;
    const last = path.at(-1);
    if (
      coord &&
      last &&
      adjacent(last, coord) &&
      !path.some((item) => same(item, coord))
    )
      setPath([...path, coord]);
  };
  const selectWithKeyboard = (coord: Coord) => {
    const current = selectedRef.current;
    const last = current[current.length - 1];
    const next =
      !last ||
      !adjacent(last, coord) ||
      current.some((item) => same(item, coord))
        ? [coord]
        : [...current, coord];
    setPath(next);
  };
  const submit = () => {
    const activePath = selectedRef.current;
    if (!activePath.length) return;
    const found = puzzle.themeWords.find((item) =>
      matchesStoredPath(item, activePath),
    );
    if (found && !solved.some((item) => item.word === found.word)) {
      const next = [...solved, found];
      const unlocksHint =
        !found.isSpangram && solvedThemeCount < hintableWords.length - 1;
      setSolved(next);
      setMessage(
        found.isSpangram
          ? spanish
            ? "Spangram encontrado."
            : "Spangram found."
          : spanish
            ? `${found.word.toLowerCase()} encontrada.${unlocksHint ? " Se desbloqueó una nueva pista." : ""}`
            : `${found.word.toLowerCase()} found.${unlocksHint ? " A new hint was unlocked." : ""}`,
      );
    } else if (found) {
      setMessage(
        spanish
          ? `${found.word.toLowerCase()} ya fue encontrada.`
          : `${found.word.toLowerCase()} was already found.`,
      );
    } else {
      setMessage(
        spanish
          ? "Esa ruta no es una de las rutas temáticas."
          : "That is not one of the theme paths.",
      );
    }
    setPath([]);
  };
  const end = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return;
    pointerId.current = null;
    if (selectedRef.current.length > 1) submit();
    else setPath([]);
  };
  const cancelPointer = (event: PointerEvent<HTMLDivElement>) => {
    if (pointerId.current !== event.pointerId) return;
    pointerId.current = null;
    setPath([]);
  };
  const clearSelection = () => {
    pointerId.current = null;
    setPath([]);
    setMessage(
      spanish
        ? "Ruta borrada. Elige una letra para comenzar de nuevo."
        : "Path cleared. Choose a letter to begin again.",
    );
  };
  const showHint = () => {
    if (!nextHintWord || hintedWords.length >= unlockedHintCount) return;
    setHintedWords((current) => [...current, nextHintWord.word]);
    const anotherHintIsReady = hintedWords.length + 1 < unlockedHintCount;
    setMessage(
      anotherHintIsReady
        ? spanish
          ? "Se reveló una definición. Hay otra pista desbloqueada."
          : "A definition was revealed. Another unlocked hint is ready."
        : spanish
          ? "Se reveló una definición. Encuentra una palabra temática para desbloquear otra."
          : "A definition was revealed. Find a theme word to unlock another one.",
    );
  };
  if (!playable.setId || !puzzle.grid.length)
    return <GameLoading error={playable.error} />;
  if (hasWon)
    return (
      <main
        className={cx(
          styles,
          "game-stage",
          "strands-stage",
          "grid",
          "place-items-center",
        )}
      >
        <ResultDialog
          eyebrow={`STRANDS · ${level} · ${spanish ? "BLOQUE" : "BLOCK"} ${block}`}
          title={spanish ? "Tema completado." : "Theme complete."}
          summary={
            spanish
              ? `${puzzle.themeWords.length} palabras encontradas · tu serie quedó registrada.`
              : `${puzzle.themeWords.length} words found · your set is recorded.`
          }
          onRestart={restart}
        />
      </main>
    );

  return (
    <main className={cx(styles, "game-stage", "strands-stage")}>
      <div className={styles["strands-layout"]}>
        <header className={styles["strands-theme"]}>
          <h1>{puzzle.theme}</h1>
          <p className={styles["strands-progress"]}>
            <strong>{solved.length}</strong>{" "}
            {spanish
              ? `de ${puzzle.themeWords.length} palabras encontradas`
              : `of ${puzzle.themeWords.length} words found`}
          </p>
          <div className={styles["strands-progress-track"]} aria-hidden="true">
            <span
              style={{
                width: `${(solved.length / puzzle.themeWords.length) * 100}%`,
              }}
            />
          </div>
        </header>
        <section
          className={styles["strands-board"]}
          aria-label={
            spanish ? "Tablero de letras de Strands" : "Strands letter board"
          }
        >
          <div className={styles["strands-legend"]}>
            <span>{spanish ? "Palabra temática" : "Theme word"}</span>
            <span>Spangram</span>
          </div>
          <div
            className={styles["strands-grid"]}
            onPointerDown={begin}
            onPointerMove={extend}
            onPointerUp={end}
            onPointerCancel={cancelPointer}
            onLostPointerCapture={cancelPointer}
          >
            <svg
              className={cx(styles, "strands-paths")}
              viewBox="0 0 800 600"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              {solved.map((word) => (
                <polyline
                  className={
                    word.isSpangram ? styles["is-spangram"] : undefined
                  }
                  fill="none"
                  key={word.word}
                  points={pathPoints(word.coords)}
                />
              ))}
              {selected.length > 1 && (
                <polyline
                  className={styles["is-live"]}
                  fill="none"
                  points={pathPoints(selected)}
                />
              )}
            </svg>
            {puzzle.grid.map((row, r) =>
              row.map((letter, c) => {
                const coord: Coord = [r, c];
                const key = `${r}-${c}`;
                const isSelected = selected.some((item) => same(item, coord));
                const isSolved = solvedCoords.has(key);
                const isSpangram = spangramCoords.has(key);
                return (
                  <button
                    type="button"
                    className={cx(
                      styles,
                      "strands-cell",
                      isSelected && "is-selected",
                      isSolved && "is-solved",
                      isSpangram && "is-spangram",
                    )}
                    key={key}
                    disabled={isSolved}
                    aria-pressed={isSelected}
                    aria-label={
                      spanish
                        ? `Letra ${letter}, fila ${r + 1}, columna ${c + 1}`
                        : `Letter ${letter}, row ${r + 1}, column ${c + 1}`
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        selectWithKeyboard(coord);
                      }
                    }}
                  >
                    <span>{letter}</span>
                  </button>
                );
              }),
            )}
          </div>
          <div className={styles["strands-board-footer"]}>
            <p className={styles["strands-feedback"]} role="status">
              {selected.length ? (
                <strong className={styles["strands-selection"]}>
                  {wordFor(selected)}
                </strong>
              ) : (
                message
              )}
            </p>
            <div
              className={styles["strands-path-actions"]}
              role="group"
              aria-label={spanish ? "Controles de la ruta" : "Path controls"}
            >
              <button
                className={cx(styles, "strands-button", "strands-primary")}
                disabled={selected.length < 2}
                onClick={submit}
                aria-label={
                  spanish
                    ? "Enviar palabra seleccionada"
                    : "Submit selected word"
                }
              >
                {spanish ? "Enviar palabra" : "Submit word"}{" "}
                <ArrowRight size={16} aria-hidden="true" />
              </button>
              <button
                className={cx(styles, "strands-button", "strands-clear")}
                disabled={!selected.length}
                onClick={clearSelection}
              >
                {spanish ? "Borrar ruta" : "Clear path"}
              </button>
            </div>
          </div>
        </section>
        <aside
          className={styles["strands-support"]}
          aria-label={spanish ? "Pistas y ayuda" : "Hints and help"}
        >
          <div className={styles["strands-support-actions"]}>
            <button
              aria-label={
                spanish
                  ? "Mostrar la siguiente definición"
                  : "Show the next definition"
              }
              className={cx(styles, "strands-button", "strands-hint-control")}
              disabled={
                !nextHintWord || hintedWords.length >= unlockedHintCount
              }
              onClick={showHint}
            >
              <Lightbulb size={17} aria-hidden="true" />{" "}
              {spanish ? "Pista" : "Hint"}{" "}
              <span>
                {hintedWords.length}/{hintableWords.length}
              </span>
            </button>
            <button
              className={cx(styles, "strands-button", "strands-help-control")}
              onClick={() => {
                setTutorialStep(0);
                setTutorial(true);
              }}
            >
              <CircleHelp size={17} aria-hidden="true" />{" "}
              {spanish ? "Cómo jugar" : "How to play"}
            </button>
          </div>
          {revealedHints.length > 0 && (
            <ol
              aria-label={
                spanish ? "Definiciones reveladas" : "Revealed definitions"
              }
              className={styles["strands-hints"]}
            >
              {revealedHints.map((word, index) => (
                <li key={word.word}>
                  <strong>
                    {spanish ? `Pista ${index + 1}:` : `Hint ${index + 1}:`}
                  </strong>{" "}
                  {word.definition ??
                    (spanish
                      ? "Una palabra relacionada con el tema."
                      : "A word connected with the theme.")}
                </li>
              ))}
            </ol>
          )}
        </aside>
      </div>
      {tutorial && (
        <dialog
          ref={tutorialDialog}
          className={styles["strands-modal"]}
          aria-labelledby="strands-how-title"
          onCancel={() => setTutorial(false)}
        >
          <button
            className={styles["strands-close"]}
            onClick={() => setTutorial(false)}
            aria-label={spanish ? "Cerrar instrucciones" : "Close instructions"}
          >
            <X size={20} />
          </button>
          <h2 id="strands-how-title">
            {spanish ? "Cómo jugar" : "How to play"}
          </h2>
          <div
            className={cx(
              styles,
              "strands-demo-path",
              tutorialStep === 1 && "is-spangram",
            )}
            aria-hidden="true"
          >
            {(tutorialStep === 0 ? "BANANA" : "BOOKWORDS")
              .split("")
              .map((letter, index) => (
                <span key={index}>{letter}</span>
              ))}
          </div>
          <div className={styles["strands-instruction-copy"]}>
            <h3>
              {tutorialStep === 0
                ? spanish
                  ? "Encuentra las palabras temáticas"
                  : "Find the theme words"
                : spanish
                  ? "Encuentra el spangram"
                  : "Find the spangram"}
            </h3>
            {tutorialStep === 0 ? (
              <>
                <p>
                  {spanish
                    ? "Arrastra por letras contiguas para formar palabras relacionadas con el tema. Cada letra resuelta pertenece a una sola ruta."
                    : "Drag through touching letters to find words that fit the theme. Each solved letter belongs to one path."}
                </p>
                <p>
                  {spanish
                    ? "Puedes ver una definición al comenzar. Cada palabra temática encontrada desbloquea otra."
                    : "One definition is available at the start. Each theme word you find unlocks another."}
                </p>
              </>
            ) : (
              <>
                <p>
                  {spanish
                    ? "El spangram describe el tema y conecta dos bordes opuestos del tablero. Su ruta puede doblarse."
                    : "The spangram describes the theme and connects opposite edges of the board. Its path can bend."}
                </p>
                <p>
                  {spanish
                    ? "Cuenta como una palabra y se marca en dorado al encontrarlo."
                    : "It counts as a word and turns gold when you find it."}
                </p>
              </>
            )}
          </div>
          <div className={styles["strands-tutorial-footer"]}>
            {tutorialStep === 1 && (
              <button
                className={cx(styles, "strands-button", "strands-clear")}
                onClick={() => setTutorialStep(0)}
              >
                {spanish ? "Atrás" : "Back"}
              </button>
            )}
            <button
              className={cx(styles, "strands-button", "strands-primary")}
              onClick={() =>
                tutorialStep === 0 ? setTutorialStep(1) : setTutorial(false)
              }
            >
              {tutorialStep === 0
                ? spanish
                  ? "Siguiente"
                  : "Next"
                : spanish
                  ? "Empezar"
                  : "Start"}{" "}
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </dialog>
      )}
    </main>
  );
}
