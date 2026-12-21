"use client";

import { GameLoading } from "@/views/games/components/GameLoading";
/* eslint-disable react-hooks/set-state-in-effect */

import { useEffect, useMemo, useState } from "react";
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
import gameStyles from "./connections.module.css";
import { connectionsData, type ConnectionsGroup } from "./content";

const styles = { ...sharedStyles, ...gameStyles };

type Card = { id: string; text: string; groupId: string };

export function ConnectionsGame({
  game: _game,
}: Readonly<{ game: VocabularyGame }>) {
  void _game;
  const { locale } = useAccount();
  const spanish = locale === "es";
  const level = useGameLevel("connections");
  const [result, setResult] = useState<"won" | "lost" | null>(null);
  const progress = useGameProgress("connections", level);
  const block = progress.snapshot.block;
  const playable = usePlayableSet<{ groups: ConnectionsGroup[] }>(
    "connections",
    level,
    block,
    { groups: connectionsData },
  );
  const groups = playable.content.groups?.length
    ? playable.content.groups
    : connectionsData;
  const allCards = useMemo<Card[]>(
    () =>
      groups.flatMap((group) =>
        group.words.map((text) => ({
          id: `${group.id}-${text}`,
          text,
          groupId: group.id,
        })),
      ),
    [groups],
  );
  const [cards, setCards] = useState(() => allCards);
  const [selected, setSelected] = useState<string[]>([]);
  const [solved, setSolved] = useState<ConnectionsGroup[]>([]);
  const [mistakes, setMistakes] = useState(4);
  const [shaking, setShaking] = useState(false);
  const [status, setStatus] = useState(
    spanish
      ? "Selecciona cuatro palabras relacionadas."
      : "Select four related words.",
  );
  useRecordRoundOutcome(
    progress,
    "connections",
    level,
    playable.setId,
    result,
    result === "won" ? 4 : solved.length,
    4,
    playable.setCount || 8,
  );

  useEffect(() => {
    setCards(shuffle(allCards));
    setSelected([]);
    setSolved([]);
    setMistakes(4);
    setResult(null);
    setStatus(
      spanish
        ? "Selecciona cuatro palabras relacionadas."
        : "Select four related words.",
    );
  }, [allCards, spanish]);

  const toggle = (id: string) => {
    if (result) return;
    setSelected((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : current.length < 4
          ? [...current, id]
          : current,
    );
  };

  const submit = () => {
    if (selected.length !== 4 || result) return;
    const picked = cards.filter((card) => selected.includes(card.id));
    const groupId = picked[0]?.groupId;
    const match =
      picked.length === 4 && picked.every((card) => card.groupId === groupId);
    if (match) {
      const group = groups.find((item) => item.id === groupId);
      if (!group) return;
      const nextSolved = [...solved, group];
      setSolved(nextSolved);
      setCards((current) => current.filter((card) => card.groupId !== groupId));
      setSelected([]);
      setStatus(
        nextSolved.length === groups.length
          ? spanish
            ? "Puzzle completado."
            : "Puzzle complete."
          : spanish
            ? "Grupo encontrado. Sigue así."
            : "Group found. Keep going.",
      );
      if (nextSolved.length === groups.length) setResult("won");
      return;
    }
    setShaking(true);
    window.setTimeout(() => setShaking(false), 420);
    const categoryCounts = picked.reduce(
      (acc, card) => {
        acc[card.groupId] = (acc[card.groupId] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>,
    );
    const isOneAway = Object.values(categoryCounts).some(
      (count) => count === 3,
    );
    const nextMistakes = mistakes - 1;
    setMistakes(nextMistakes);
    setStatus(
      nextMistakes
        ? isOneAway
          ? spanish
            ? "Falta una…"
            : "One away..."
          : spanish
            ? "Esas palabras no comparten una conexión."
            : "Those words do not share one connection."
        : spanish
          ? "No quedan intentos."
          : "No mistakes remaining.",
    );
    if (!nextMistakes) setResult("lost");
  };

  const restart = () => {
    setCards(shuffle(allCards));
    setSelected([]);
    setSolved([]);
    setMistakes(4);
    setShaking(false);
    setStatus(
      spanish
        ? "Selecciona cuatro palabras relacionadas."
        : "Select four related words.",
    );
    setResult(null);
    void playable.reload();
  };

  if (!playable.setId) return <GameLoading error={playable.error} />;

  return (
    <main className={cx(styles, "game-stage", gameStyles.stage)}>
      <header className="mx-auto mb-[clamp(16px,3vh,26px)] w-full max-w-[760px] text-center">
        <h1 className="mb-2 text-[clamp(32px,4vw,52px)] font-bold leading-none tracking-[-.06em]">
          {spanish ? "Conexiones" : "Connections"}
        </h1>
        <p className="text-base leading-[1.3] text-[#5d5e5a]">
          {spanish
            ? `Crea cuatro grupos de cuatro · ${playable.setCount || 8} series en este bloque.`
            : `Create four groups of four · ${playable.setCount || 8} sets in this block.`}
        </p>
      </header>

      <section
        className="mx-auto my-auto w-full max-w-[760px]"
        aria-label={
          spanish
            ? "Tablero de palabras de Conexiones"
            : "Connections word board"
        }
      >
        <div className="mb-2.5 grid gap-2.5">
          {solved.map((group) => (
            <div
              className={gameStyles.solvedGroup}
              style={{ background: group.bannerBg }}
              key={group.id}
            >
              <strong className="text-sm font-extrabold leading-[1.1] tracking-[.04em]">
                {group.category}
              </strong>
              <span className="text-[15px] leading-[1.25]">
                {group.words.join(", ")}
              </span>
            </div>
          ))}
        </div>
        <div
          className={cx(
            styles,
            "grid",
            "grid-cols-4",
            "gap-2.5",
            shaking && "is-shaking",
            "max-[760px]:gap-1.5",
            "max-[420px]:grid-cols-2",
          )}
        >
          {cards.map((card) => (
            <button
              className={gameStyles.tile}
              aria-pressed={selected.includes(card.id)}
              key={card.id}
              onClick={() => toggle(card.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggle(card.id);
                }
              }}
            >
              {card.text}
            </button>
          ))}
        </div>
        <div className="mt-[clamp(14px,3vh,28px)] grid justify-items-center gap-[clamp(12px,2vh,18px)]">
          <div className={gameStyles.mistakes}>
            <span>
              {spanish ? "Intentos restantes:" : "Mistakes remaining:"}
            </span>
            <span className="flex gap-2">
              {Array.from({ length: 4 }, (_, index) => (
                <i
                  className={`size-[13px] rounded-full ${index >= mistakes ? "bg-[#c9c6bd]" : "bg-red-500 shadow-[0_0_0_2px_#fff,0_0_9px_rgba(239,68,68,.42)]"}`}
                  key={index}
                />
              ))}
            </span>
          </div>
          <div className="flex flex-wrap justify-center gap-3 max-[420px]:gap-2">
            <button
              className={gameStyles.shuffle}
              onClick={() => setCards(shuffle(cards))}
            >
              {spanish ? "Mezclar" : "Shuffle"}
            </button>
            <button
              className={gameStyles.deselect}
              disabled={!selected.length}
              onClick={() => setSelected([])}
            >
              {spanish ? "Deseleccionar" : "Deselect All"}
            </button>
            <button
              className={gameStyles.submit}
              disabled={selected.length !== 4}
              onClick={submit}
            >
              {spanish ? "Enviar" : "Submit"}
            </button>
          </div>
          <p className="text-center text-sm text-[#5a5b57]" aria-live="polite">
            {status}
          </p>
        </div>
      </section>

      {result && (
        <ResultDialog
          eyebrow={
            spanish
              ? result === "won"
                ? "ENCONTRASTE LOS CUATRO GRUPOS"
                : "PUZZLE TERMINADO"
              : result === "won"
                ? "ALL FOUR GROUPS FOUND"
                : "PUZZLE ENDED"
          }
          title={
            spanish
              ? result === "won"
                ? "Excelente."
                : "Inténtalo de nuevo."
              : result === "won"
                ? "Excellent."
                : "Try again."
          }
          summary={
            spanish
              ? result === "won"
                ? "Encontraste todas las conexiones."
                : "El tablero está listo para otro intento."
              : result === "won"
                ? "You found every connection."
                : "The board is ready for another pass."
          }
          onRestart={restart}
        />
      )}
    </main>
  );
}
