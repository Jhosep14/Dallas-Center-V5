"use client";

import { GameLoading } from "@/views/games/components/GameLoading";

import type { MouseEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cx } from "@/styles/cx";
import { useAccount } from "@/views/components/AccountProvider";
import sharedStyles from "@/views/games/components/game-shell.module.css";
import {
  Lives,
  ResultDialog,
  ScoreLabel,
} from "@/views/games/components/GamePrimitives";
import { useGameLevel, usePlayableSet } from "@/views/games/shared/playable";
import {
  useGameProgress,
  useRecordRoundOutcome,
} from "@/views/games/shared/progression-client";
import { shuffle } from "@/views/games/shared/randomize";
import { getVocabularyImage } from "@/views/games/shared/vocabulary/assets/vocabularyImages";
import type { VocabularyGame } from "@/views/games/shared/vocabulary/vocabulary.types";
import { CardFlight } from "./CardFlight";
import {
  dollStages,
  hiddenVocabularyContent,
  type HiddenTopicPool,
  type MemoryPicture,
} from "./content";
import gameStyles from "./hidden-words.module.css";
import { MatryoshkaDoll } from "./MatryoshkaDoll";

const styles = { ...sharedStyles, ...gameStyles };

type Phase = "matching" | "saving" | "swallowing" | "won" | "gameover";

const STAGE_SIZES = [3, 4, 5, 6];

function getTileImageSrc(picture: MemoryPicture): string {
  if (picture.imageSrc) return picture.imageSrc;
  if (picture.imageId) {
    try {
      return getVocabularyImage(picture.imageId).src;
    } catch {
      return "";
    }
  }
  return "";
}

function selectTopicPair(
  pools: HiddenTopicPool[],
  blockId: number,
  consumed: Set<string>,
  randomize = true,
): HiddenTopicPool[] {
  const active = pools
    .map((pool) => ({
      ...pool,
      pictures: pool.pictures.filter((picture) => !consumed.has(picture.id)),
    }))
    .filter((pool) => pool.pictures.length);
  const inBlock = active.filter((pool) =>
    pool.pictures.some((picture) => picture.blockId === blockId),
  );
  const candidates = inBlock.length >= 2 ? inBlock : active;
  return (randomize ? shuffle(candidates) : candidates).slice(0, 2);
}

function selectRoundPictures(
  pools: HiddenTopicPool[],
  blockId: number,
  consumed: Set<string>,
  randomize = true,
) {
  const topics = selectTopicPair(pools, blockId, consumed, randomize);
  const topicPictures = topics.flatMap((pool) => pool.pictures);
  const blockPictures = topicPictures.filter(
    (picture) => picture.blockId === blockId && !consumed.has(picture.id),
  );
  const unusedPictures = topicPictures.filter(
    (picture) => !consumed.has(picture.id),
  );
  const candidates =
    blockPictures.length >= 18 ? blockPictures : unusedPictures;
  return {
    topics,
    pictures: (randomize ? shuffle(candidates) : candidates).slice(0, 18),
  };
}

export function HiddenVocabularyGame({
  game: _game,
}: Readonly<{ game: VocabularyGame }>) {
  void _game;
  const { locale } = useAccount();
  const spanish = locale === "es";
  const level = useGameLevel("hidden-words");
  const progress = useGameProgress("hidden-words", level);
  const currentBlock = progress.snapshot.block;
  const fallbackSet = useMemo(
    () => ({
      stages: dollStages,
      topicPools: hiddenVocabularyContent.topicPools ?? [],
    }),
    [],
  );
  const playable = usePlayableSet<{
    stages: typeof dollStages;
    topicPools?: HiddenTopicPool[];
    topics?: Array<{ topic: string; term_ids: string[] }>;
    assetStatus?: string;
    wordPool?: Array<{ term_id: string; english: string; spanish?: string }>;
    rounds?: string[][];
  }>("hidden-words", level, currentBlock, fallbackSet);

  const activeStages = playable.content.stages?.length
    ? playable.content.stages
    : dollStages;
  const topicPools = useMemo(
    () => playable.content.topicPools ?? [],
    [playable.content.topicPools],
  );
  const hasTopicPools = topicPools.length >= 2;
  const initialRound = hasTopicPools
    ? selectRoundPictures(topicPools, currentBlock, new Set(), false)
    : { topics: [], pictures: activeStages[0]?.pictures ?? [] };

  const [phase, setPhase] = useState<Phase>("matching");
  const [stageIndex, setStageIndex] = useState(0);
  const [pictureIndex, setPictureIndex] = useState(0);
  const [saved, setSaved] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<"correct" | "wrong" | null>(null);
  const [lives, setLives] = useState(3);
  const [score, setScore] = useState(0);
  const [selectedTopics, setSelectedTopics] = useState<HiddenTopicPool[]>(
    initialRound.topics,
  );
  const [consumedIds, setConsumedIds] = useState<string[]>([]);
  const [roundPictures, setRoundPictures] = useState<MemoryPicture[]>(
    initialRound.pictures,
  );
  const [displayPictures, setDisplayPictures] = useState(
    initialRound.pictures.slice(0, STAGE_SIZES[0]),
  );

  // Flight animation state
  const [flightData, setFlightData] = useState<{
    imageSrc: string;
    label: string;
    startRect: { left: number; top: number; width: number; height: number };
    targetRect: { left: number; top: number; width: number; height: number };
  } | null>(null);

  const stageElement = useRef<HTMLElement>(null);
  const activeDollContainerRef = useRef<HTMLDivElement>(null);

  const stage = activeStages[stageIndex] ?? dollStages[stageIndex];
  const stagePictures = stage?.pictures ?? [];
  const target = stagePictures[pictureIndex];
  const targetRequired = stagePictures.length || STAGE_SIZES[stageIndex] || 3;

  useRecordRoundOutcome(
    progress,
    "hidden-words",
    level,
    playable.setId,
    phase === "won" || phase === "gameover" ? phase : null,
    phase === "won" ? 18 : saved.length,
    18,
    playable.setCount || 15,
  );

  useEffect(() => {
    if (!hasTopicPools) return;
    const timeout = window.setTimeout(() => {
      const nextRound = selectRoundPictures(
        topicPools,
        currentBlock,
        new Set(),
      );
      setStageIndex(0);
      setPictureIndex(0);
      setSaved([]);
      setSelected(null);
      setFeedback(null);
      setLives(3);
      setScore(0);
      setFlightData(null);
      setPhase("matching");
      setSelectedTopics(nextRound.topics);
      setRoundPictures(nextRound.pictures);
      setDisplayPictures(
        shuffle(
          (activeStages[0]?.pictures ?? nextRound.pictures).slice(
            0,
            STAGE_SIZES[0],
          ),
        ),
      );
    }, 0);
    return () => window.clearTimeout(timeout);
  }, [activeStages, currentBlock, hasTopicPools, topicPools]);

  // Stage transition / swallowing animation timer
  useEffect(() => {
    if (phase !== "swallowing") return;
    const timeout = window.setTimeout(() => {
      if (stageIndex + 1 >= activeStages.length) {
        setPhase("won");
      } else {
        const nextStageIdx = stageIndex + 1;
        const nextStage = activeStages[nextStageIdx];
        const nextPictures = nextStage.pictures;
        setStageIndex(nextStageIdx);
        setDisplayPictures(
          shuffle(nextPictures.length ? nextPictures : nextStage.pictures),
        );
        setPictureIndex(0);
        setSaved([]);
        setSelected(null);
        setFeedback(null);
        setPhase("matching");
      }
    }, 2800);
    return () => window.clearTimeout(timeout);
  }, [activeStages, phase, stageIndex]);

  const finishCorrectSave = (isLastPicture: boolean) => {
    window.setTimeout(() => {
      setFlightData(null);
      setSelected(null);
      setFeedback(null);
      if (isLastPicture) {
        setPhase("swallowing");
      } else {
        setPictureIndex((value) => value + 1);
        setPhase("matching");
      }
    }, 980);
  };

  const select = (
    picture: MemoryPicture,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    if (phase !== "matching" || selected || !target) return;
    const isCorrect = picture.id === target.id;
    setSelected(picture.id);
    setFeedback(isCorrect ? "correct" : "wrong");

    if (!isCorrect) {
      setLives((value) => value - 1);
      return;
    }

    const doll = activeDollContainerRef.current?.getBoundingClientRect();
    const source = event.currentTarget.getBoundingClientRect();

    if (doll && source) {
      setFlightData({
        imageSrc: getTileImageSrc(picture),
        label: picture.label || picture.word,
        startRect: {
          left: source.left,
          top: source.top,
          width: source.width,
          height: source.height,
        },
        targetRect: {
          left: doll.left,
          top: doll.top,
          width: doll.width,
          height: doll.height,
        },
      });
    }

    setSaved((current) => [...current, picture.id]);
    setScore((value) => value + 100);
    setPhase("saving");
    finishCorrectSave(pictureIndex + 1 >= targetRequired);
  };

  const continueAfterWrong = useCallback(() => {
    if (feedback !== "wrong") return;
    if (lives <= 0) {
      setPhase("gameover");
    } else {
      setSelected(null);
      setFeedback(null);
    }
  }, [feedback, lives, setFeedback, setSelected, setPhase]);

  // Keyboard shortcut handlers
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (phase === "matching" && !selected) {
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= displayPictures.length) {
          const pic = displayPictures[num - 1];
          if (pic && !saved.includes(pic.id)) {
            const btn = stageElement.current?.querySelector(
              `button[data-option-index="${num - 1}"]`,
            ) as HTMLButtonElement | null;
            if (btn) btn.click();
          }
        }
      } else if (feedback === "wrong" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        continueAfterWrong();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [continueAfterWrong, displayPictures, feedback, phase, saved, selected]);

  const startNextTopicRound = () => {
    let nextConsumed = [
      ...consumedIds,
      ...roundPictures.map((picture) => picture.id),
    ];
    let consumed = new Set(nextConsumed);
    if (
      topicPools.length &&
      topicPools.every((topic) =>
        topic.pictures.every((picture) => consumed.has(picture.id)),
      )
    ) {
      nextConsumed = [];
      consumed = new Set();
    }
    const nextRound = hasTopicPools
      ? selectRoundPictures(topicPools, currentBlock, consumed)
      : { topics: [], pictures: activeStages[0]?.pictures ?? [] };
    setConsumedIds(nextConsumed);
    setSelectedTopics(nextRound.topics);
    setRoundPictures(nextRound.pictures);
    setStageIndex(0);
    setPictureIndex(0);
    setDisplayPictures(shuffle(nextRound.pictures.slice(0, STAGE_SIZES[0])));
    setSaved([]);
    setSelected(null);
    setFeedback(null);
    setPhase("matching");
    void playable.reload();
  };

  const restart = () => {
    const nextRound = hasTopicPools
      ? selectRoundPictures(topicPools, currentBlock, new Set())
      : { topics: [], pictures: activeStages[0]?.pictures ?? [] };
    setPhase("matching");
    setStageIndex(0);
    setPictureIndex(0);
    setSaved([]);
    setSelected(null);
    setFeedback(null);
    setLives(3);
    setScore(0);
    setFlightData(null);
    setSelectedTopics(nextRound.topics);
    setConsumedIds([]);
    setRoundPictures(nextRound.pictures);
    setDisplayPictures(
      shuffle(
        (activeStages[0]?.pictures ?? nextRound.pictures).slice(
          0,
          STAGE_SIZES[0],
        ),
      ),
    );
    void playable.reload();
  };

  if (!playable.setId) {
    return <GameLoading error={playable.error} />;
  }

  if (
    playable.content.assetStatus !== undefined &&
    playable.content.assetStatus !== "ready"
  ) {
    return (
      <main
        className={cx(
          styles,
          "game-stage hidden-match-stage hidden-match-stage--loading",
        )}
      >
        <div className={cx(styles, "hidden-loading-card")}>
          <span>
            {spanish ? "PALABRAS OCULTAS" : "HIDDEN WORDS"} · {level} ·{" "}
            {spanish ? "BLOQUE" : "BLOCK"} {currentBlock}
          </span>
          <strong>
            {spanish
              ? "Vocabulario cargado. Falta preparar las imágenes."
              : "Vocabulary set loaded. Picture matching is pending."}
          </strong>
          <p>
            {spanish
              ? "Esta serie contiene 9 palabras y la secuencia de muñecas 3, 4, 5 y 6."
              : "This set contains the agreed 9-word pool and the 3, 4, 5, 6 doll sequence."}
          </p>
          {playable.content.topics?.length ? (
            <p className={cx(styles, "hidden-loading-topics")}>
              {playable.content.topics.map((topic) => topic.topic).join(" + ")}
            </p>
          ) : null}
          <ul>
            {playable.content.wordPool?.map((word) => (
              <li key={word.term_id}>{word.english}</li>
            ))}
          </ul>
        </div>
      </main>
    );
  }

  // Victory / Gameover Result
  if (phase === "won" || phase === "gameover") {
    return (
      <main className={cx(styles, "game-stage", "hidden-result-stage", phase)}>
        <ResultDialog
          eyebrow={`${spanish ? "PALABRAS OCULTAS · BLOQUE" : "HIDDEN WORDS · BLOCK"} ${currentBlock} / 4`}
          title={
            spanish
              ? phase === "won"
                ? "¡Guardaste todas las muñecas!"
                : "Las muñecas siguen ocultas."
              : phase === "won"
                ? "All Dolls Nested & Saved!"
                : "The dolls remain hidden."
          }
          summary={
            spanish
              ? `${score} puntos · ${phase === "won" ? "+20 XP por completar" : "Gastaste las tres vidas."}`
              : `${score} points · ${phase === "won" ? "+20 XP completion bonus" : "Three lives are spent."}`
          }
          onRestart={phase === "won" ? startNextTopicRound : restart}
        >
          {phase === "won" && (
            <div
              className={cx(styles, "hidden-victory-dolls-showcase")}
              aria-label="Completed Russian Doll Collection"
            >
              <div className={cx(styles, "hidden-mantelpiece")}>
                <MatryoshkaDoll
                  stageIndex={3}
                  scale={0.68}
                  className={cx(styles, "victory-doll-xl")}
                />
                <MatryoshkaDoll
                  stageIndex={2}
                  scale={0.62}
                  className={cx(styles, "victory-doll-lg")}
                />
                <MatryoshkaDoll
                  stageIndex={1}
                  scale={0.56}
                  className={cx(styles, "victory-doll-md")}
                />
                <MatryoshkaDoll
                  stageIndex={0}
                  scale={0.5}
                  className={cx(styles, "victory-doll-sm")}
                />
              </div>
            </div>
          )}
          {selectedTopics.length ? (
            <div className={cx(styles, "hidden-topic-summary")}>
              {selectedTopics.map((topic) => topic.topic).join(" · ")}
            </div>
          ) : null}
        </ResultDialog>
      </main>
    );
  }

  const nextStage = activeStages[stageIndex + 1];

  return (
    <main
      ref={stageElement}
      data-hidden-match-stage
      className={cx(
        styles,
        "game-stage",
        "hidden-match-stage",
        `hidden-match-stage--round-${displayPictures.length}`,
        phase === "saving" && "is-saving",
        phase === "swallowing" && "is-swallowing",
      )}
    >
      {/* Top HUD: Score, Doll stage counter, Hearts / Lives */}
      <header className={cx(styles, "hidden-match-top")}>
        <ScoreLabel score={score} prefix="POINTS" />
        <div className={cx(styles, "hidden-hud-stage-pill")}>
          <span className={cx(styles, "hidden-stage-dot")} />
          <span className={cx(styles, "hidden-stage-label")}>
            {spanish ? "BLOQUE" : "BLOCK"} {currentBlock} ·{" "}
            {spanish ? "MUÑECA" : "DOLL"} {stageIndex + 1}{" "}
            {spanish ? "DE" : "OF"} {activeStages.length}
          </span>
        </div>
        <div className={cx(styles, "hidden-hud-right")}>
          <Lives count={lives} />
        </div>
      </header>

      {/* Main Interactive Stage Scene */}
      <section className={cx(styles, "hidden-match-scene")}>
        {/* Left Column: Target Word Prompt & Continue on Wrong */}
        <div className={cx(styles, "hidden-match-word")}>
          <h1 className={cx(styles, "hidden-target-prompt")}>
            {phase === "swallowing"
              ? spanish
                ? "ENCAJANDO MUÑECAS"
                : "DOLL NESTING"
              : target?.label || target?.word}
          </h1>

          {feedback === "wrong" && (
            <div className={cx(styles, "hidden-wrong-banner")}>
              <span>
                {spanish ? "Asociación incorrecta" : "Incorrect Match"}
              </span>
              <button
                className={cx(styles, "hidden-feedback-continue")}
                onClick={continueAfterWrong}
              >
                {spanish ? "CONTINUAR" : "CONTINUE"} <b>→</b>
              </button>
            </div>
          )}

          {phase === "matching" && (
            <p className={cx(styles, "hidden-instruction-subtext")}>
              {spanish
                ? "Relaciona la palabra con la imagen."
                : "Match the word to the picture."}
            </p>
          )}
        </div>

        {/* Center Column: Interactive Picture Cards Grid */}
        <div
          className={cx(
            styles,
            "hidden-photo-grid",
            `hidden-photo-grid--${displayPictures.length}`,
          )}
        >
          {displayPictures.map((picture, optionIndex) => {
            const isSaved = saved.includes(picture.id);
            const isSelected = selected === picture.id;
            const imgSrc = getTileImageSrc(picture);

            return (
              <button
                key={`${picture.id}-${optionIndex}`}
                data-option-index={optionIndex}
                className={cx(
                  styles,
                  "hidden-photo-tile",
                  isSaved && "is-saved",
                  isSelected && `is-${feedback}`,
                )}
                onClick={(event) => select(picture, event)}
                disabled={isSaved || phase !== "matching"}
                aria-label={
                  spanish
                    ? `Opción de imagen ${optionIndex + 1}: ${picture.label}`
                    : `Image option ${optionIndex + 1}: ${picture.label}`
                }
              >
                <div
                  className={cx(styles, "hidden-photo-tile-img")}
                  style={{
                    backgroundImage: imgSrc ? `url('${imgSrc}')` : undefined,
                  }}
                />
                {/* <span className={cx(styles, "hidden-photo-tile-label")}>{picture.label}</span> */}
                <div className={cx(styles, "hidden-photo-tile-highlight")} />
              </button>
            );
          })}
        </div>

        {/* Right Column: Russian Matryoshka Doll Stage */}
        <div className={cx(styles, "hidden-doll-floor")}>
          <div
            className={cx(
              styles,
              "hidden-doll-tray",
              phase === "swallowing" && "is-nesting",
            )}
          >
            {phase === "swallowing" && nextStage ? (
              <div className={cx(styles, "hidden-nesting-duo")}>
                {/* Larger Receiver Doll that opens its top half */}
                <div className={cx(styles, "hidden-doll-receiver-wrapper")}>
                  <MatryoshkaDoll
                    stageIndex={stageIndex + 1}
                    isOpen={true}
                    isNesting={true}
                    className={cx(styles, "hidden-doll--receiver")}
                  />
                </div>
                {/* Smaller Absorbed Doll that jumps/shrinks inside */}
                <div className={cx(styles, "hidden-doll-absorbed-wrapper")}>
                  <MatryoshkaDoll
                    stageIndex={stageIndex}
                    isAbsorbed={true}
                    className={cx(styles, "hidden-doll--absorbed")}
                  />
                </div>
              </div>
            ) : (
              /* Active Stage Doll */
              <div
                ref={activeDollContainerRef}
                className={cx(styles, "hidden-active-doll-wrapper")}
              >
                <MatryoshkaDoll
                  stageIndex={stageIndex}
                  isOpen={phase === "saving"}
                  isReceiving={phase === "saving"}
                  isWobbling={feedback === "wrong"}
                  totalCards={targetRequired}
                  savedCount={saved.length}
                  className={cx(styles, "hidden-active-doll")}
                />
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Parabolic 3D Card Flight Layer */}
      {flightData && (
        <CardFlight
          imageSrc={flightData.imageSrc}
          label={flightData.label}
          startRect={flightData.startRect}
          targetRect={flightData.targetRect}
        />
      )}
    </main>
  );
}
