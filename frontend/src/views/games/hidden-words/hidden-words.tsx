"use client";

import { useCallback, useState } from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { GameLoading } from "../components/GameLoading";
import { GameBackLink } from "../components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "../shared/playable";
import {
  useGameProgress,
  useRecordRoundOutcome,
  type GameProgressController,
} from "../shared/progression-client";
import type { ProgressionLevel } from "../shared/vocabulary/vocabulary.types";
import { HiddenWordsBoard } from "./board";
import type { HiddenVocabularyContent } from "./content";

const game = "hidden-words";

export function HiddenVocabularyGame() {
  const level = useGameLevel(game);
  return <Session key={level} level={level} />;
}

function Session({ level }: { level: ProgressionLevel }) {
  const progress = useGameProgress(game, level, { waitForSnapshot: true });
  const [request, setRequest] = useState(0);
  if (!progress.hydrated) return <GameLoading />;
  return (
    <Exercise
      key={request}
      level={level}
      progress={progress}
      retry={() => setRequest((n) => n + 1)}
    />
  );
}

function Exercise({
  level,
  progress,
  retry,
}: {
  level: ProgressionLevel;
  progress: GameProgressController;
  retry: () => void;
}) {
  const es = useAccount().locale === "es";
  // Keep the completed set on screen even when recording it unlocks a block.
  const [block] = useState(progress.snapshot.block);
  const [matches, setMatches] = useState<number | null>(null);
  const { content, setId, setCount, error } =
    usePlayableSet<HiddenVocabularyContent | null>(game, level, block, null);
  const loadRounds = useCallback(async () => {
    if (!content) throw new Error("Missing Hidden Words exercise");
    return content.stages.map(({ pictures }) =>
      pictures.map((picture) => {
        if (!picture.imageSrc)
          throw new Error("Missing photo for " + picture.id);
        return {
          id: picture.id,
          english: picture.word,
          src: picture.imageSrc,
          alt: picture.imageAlt || picture.label,
        };
      }),
    );
  }, [content]);

  useRecordRoundOutcome(
    progress,
    game,
    level,
    setId,
    matches === null ? null : "finished",
    matches ?? 0,
    18,
    setCount,
  );
  if (error)
    return (
      <div className="grid min-h-svh place-content-center gap-4 text-center">
        <GameBackLink dark={false} />
        <p role="alert">{es ? "No se pudo cargar el ejercicio." : error}</p>
        <button className="underline" onClick={retry}>
          {es ? "Reintentar" : "Try again"}
        </button>
      </div>
    );
  if (!content || !setId) return <GameLoading />;
  return (
    <HiddenWordsBoard
      level={level}
      loadRounds={loadRounds}
      onFinish={setMatches}
    />
  );
}
