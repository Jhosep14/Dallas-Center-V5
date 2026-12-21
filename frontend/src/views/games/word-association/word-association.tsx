"use client";

import { apiFetch } from "@/graphql/client";

import { Check, Clock3, Mic, RotateCcw, Square } from "lucide-react";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { type WordTopic } from "./topics";
import {
  scoreTravelRound,
  TRAVEL_SCORING_TOPIC,
  travelFeedbackShard,
} from "./travelScoring.mjs";
import { useWordAssociation } from "./useWordAssociation";
import styles from "./word-association.module.css";

function formatTime(milliseconds: number) {
  const seconds = Math.ceil(milliseconds / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatPoints(milliPoints: number) {
  return (milliPoints / 1000).toFixed(3);
}

const feedbackRequests = new Map<number, Promise<ReadonlySet<string>>>();

function loadFeedbackShard(id: number) {
  let request = feedbackRequests.get(id);
  if (!request) {
    request = apiFetch(
      `/assets/word-association/english-evidence-v1/${id}.json`,
      { signal: AbortSignal.timeout(2500) },
    )
      .then(async (response) => {
        if (!response.ok)
          throw new Error("English vocabulary lookup unavailable");
        const { english } = (await response.json()) as { english: string[] };
        return new Set(english);
      })
      .catch(() => {
        feedbackRequests.delete(id);
        return new Set<string>();
      });
    feedbackRequests.set(id, request);
  }
  return request;
}

export function WordAssociationGame({
  turboPreview = false,
}: {
  turboPreview?: boolean;
}) {
  const { session } = useAccount();
  const [topics, setTopics] = useState<WordTopic[]>([]);
  const [topicsError, setTopicsError] = useState(false);
  const [topicId, setTopicId] = useState<string | null>(
    turboPreview ? TRAVEL_SCORING_TOPIC : null,
  );
  const [feedbackShards, setFeedbackShards] = useState<
    Partial<Record<number, ReadonlySet<string>>>
  >({});
  const {
    phase,
    round,
    error,
    saveStatus,
    roundScore,
    modelProgress,
    modelState,
    start,
    stop,
    reset,
    retrySave,
    duration,
  } = useWordAssociation(session?.id, turboPreview);
  const activeId = round?.topicId ?? topicId;
  const activeTopic = topics.find((topic) => topic.id === activeId);
  const travel = activeId === TRAVEL_SCORING_TOPIC;
  const segments = round?.segments;
  const liveScore = useMemo(
    () => (travel ? scoreTravelRound(segments ?? []) : null),
    [travel, segments],
  );
  const finalRoundScore = roundScore?.id === round?.id ? roundScore : null;
  const score = finalRoundScore?.scoring ?? liveScore;
  const active = phase === "listening";
  const locked = phase === "preparing" || active || phase === "finishing";
  const completed = phase === "completed";
  const time = formatTime(round?.remainingMs ?? duration);
  const heard = (round?.recent ?? []).map((item) => ({
    ...item,
    shard: travelFeedbackShard(item.word, activeId ?? undefined),
  }));
  const recent = heard
    .filter(
      ({ shard, word }) => shard === null || feedbackShards[shard]?.has(word),
    )
    .reverse();
  const pendingShards = [
    ...new Set(
      heard.flatMap(({ shard }) =>
        shard !== null && !feedbackShards[shard] ? [shard] : [],
      ),
    ),
  ]
    .sort((a, b) => a - b)
    .join(",");

  useEffect(() => {
    if (!pendingShards) return;
    let current = true;
    for (const value of pendingShards.split(",")) {
      const id = Number(value);
      void loadFeedbackShard(id).then((words) => {
        if (current)
          setFeedbackShards((previous) => ({ ...previous, [id]: words }));
      });
    }
    return () => {
      current = false;
    };
  }, [pendingShards]);

  useEffect(() => {
    const controller = new AbortController();
    void apiFetch("/api/word-association/topics", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Topics unavailable");
        const payload = (await response.json()) as { topics: WordTopic[] };
        if (!Array.isArray(payload.topics) || payload.topics.length === 0)
          throw new Error("Topics unavailable");
        setTopics(
          turboPreview
            ? payload.topics.filter(
                (topic) => topic.id === TRAVEL_SCORING_TOPIC,
              )
            : payload.topics,
        );
      })
      .catch((caught: unknown) => {
        if (caught instanceof DOMException && caught.name === "AbortError")
          return;
        setTopicsError(true);
      });
    return () => controller.abort();
  }, [turboPreview]);

  const status =
    phase === "preparing"
      ? modelState === "ready"
        ? "Setting up microphone…"
        : modelProgress === null
          ? "Setting up microphone and speech model…"
          : `Loading speech model ${Math.round(modelProgress * 100)}%`
      : phase === "listening"
        ? "Listening"
        : phase === "finishing"
          ? "Finishing transcription…"
          : completed
            ? round?.endReason === "timeout"
              ? "Time is up"
              : "Round finished"
            : modelState === "loading"
              ? modelProgress === null
                ? "Preparing speech model…"
                : `Preparing speech model ${Math.round(modelProgress * 100)}%`
              : modelState === "error"
                ? "Model not ready"
                : "Ready when you are";

  return (
    <main className={styles.page} lang="en">
      <div className={styles.content}>
        <header className={styles.header}>
          <div>
            <h1>
              Word Association<span className={styles.headingDot}>.</span>
            </h1>
            <p>Choose a topic. Say the words that come to mind.</p>
          </div>
          <div className={styles.timer} aria-label={`${time} remaining`}>
            <Clock3 size={17} aria-hidden="true" />
            <span>{time}</span>
          </div>
        </header>

        <section
          className={styles.topicSection}
          aria-labelledby="word-topics-title"
        >
          <div className={styles.sectionHeading}>
            <h2 id="word-topics-title">Choose a topic</h2>
            <span>One round · 1 minute</span>
          </div>
          {topicsError ? (
            <p className={styles.topicError} role="alert">
              Topics could not be loaded. Reload the page to try again.
            </p>
          ) : null}
          {!topicsError && topics.length === 0 ? (
            <p className={styles.loading}>Loading topics…</p>
          ) : null}
          <div className={styles.topics} role="group" aria-label="Topics">
            {topics.map((topic) => (
              <button
                key={topic.id}
                type="button"
                disabled={locked || completed}
                aria-pressed={topicId === topic.id}
                className={`${styles.topic} ${topicId === topic.id ? styles.topicSelected : ""}`}
                onClick={() => setTopicId(topic.id)}
              >
                {topicId === topic.id && <Check size={14} aria-hidden="true" />}
                {topic.label}
              </button>
            ))}
          </div>
        </section>

        <div className={styles.workspace}>
          <section
            className={styles.speakingSection}
            aria-labelledby="speaking-title"
          >
            <div className={styles.panelHeading}>
              <div>
                <h2 id="speaking-title">Your speaking space</h2>
                <p>
                  Say one word or short phrase at a time, with a brief pause.
                </p>
              </div>
              <span
                className={`${styles.status} ${active ? styles.statusActive : ""}`}
              >
                <span />
                {status}
              </span>
            </div>
            <div className={styles.speakingPanel}>
              <div className={styles.panelTopline}>
                <span>{activeTopic ? activeTopic.label : "Your topic"}</span>
                <span>IN ENGLISH</span>
              </div>
              <div className={styles.wordStage} aria-hidden="true">
                {recent.map((item, index) => (
                  <span
                    key={item.id}
                    className={`${styles.spokenWord} ${item.duplicate ? styles.duplicateWord : ""}`}
                    style={
                      {
                        "--word-opacity": 1 - index * 0.16,
                        "--word-offset": `${index * -37}px`,
                        "--word-scale": 1 - index * 0.12,
                      } as CSSProperties
                    }
                  >
                    {item.word}
                  </span>
                ))}
              </div>
              <div className={styles.micArea}>
                {completed ? (
                  <button
                    type="button"
                    className={styles.againButton}
                    disabled={
                      saveStatus === "saving" || saveStatus === "failed"
                    }
                    onClick={reset}
                  >
                    <RotateCcw size={17} />
                    {saveStatus === "saving" ? "Saving…" : "Play again"}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`${styles.micButton} ${active ? styles.micButtonActive : ""}`}
                    disabled={
                      !activeTopic ||
                      phase === "preparing" ||
                      phase === "finishing" ||
                      topicsError
                    }
                    onClick={() =>
                      active ? stop() : topicId && start(topicId)
                    }
                    aria-label={active ? "Stop listening" : "Start speaking"}
                  >
                    {active ? (
                      <Square
                        size={24}
                        fill="currentColor"
                        aria-hidden="true"
                      />
                    ) : (
                      <Mic size={27} strokeWidth={1.8} aria-hidden="true" />
                    )}
                  </button>
                )}
                <span className={styles.micCaption}>
                  {completed
                    ? "Choose another topic or try again"
                    : active
                      ? "Press to finish"
                      : phase === "preparing"
                        ? "Allow microphone access if prompted"
                        : phase === "finishing"
                          ? "Finishing…"
                          : !topicId
                            ? "Choose a topic to start"
                            : "Press to speak"}
                </span>
              </div>
            </div>
            <p className={styles.microcopy}>
              {turboPreview
                ? "Whisper Large V3 Turbo · Local preview"
                : "The local speech model downloads on first use (about 270 MB)."}
            </p>
            {error && (
              <p className={styles.error} role="alert">
                {error}
              </p>
            )}
          </section>

          <section className={styles.listSection} aria-labelledby="words-title">
            <div className={styles.panelHeading}>
              <div>
                <h2 id="words-title">Your words</h2>
                <p>
                  {travel
                    ? "Travel terms score once. New terms are checked when the round ends."
                    : "Words are checked against the topic when the round ends."}
                </p>
              </div>
            </div>
            <div className={styles.listPanel}>
              <div className={styles.listHeader}>
                <div>
                  <span>WORDS COUNTED</span>
                  <strong aria-live="polite">{score?.count ?? 0}</strong>
                </div>
                <div className={styles.pointsTotal}>
                  <span>TOTAL POINTS</span>
                  <strong aria-live="polite">
                    {formatPoints(score?.milliPoints ?? 0)}
                  </strong>
                </div>
              </div>
              <div className={styles.listBody}>
                {score?.rows.length ? (
                  <ul className={styles.scoredWords}>
                    {score.rows.map(
                      ({ spoken, status, entry, milliPoints }) => (
                        <li
                          key={spoken}
                          className={
                            status === "off-topic" ? styles.offTopic : undefined
                          }
                        >
                          <div>
                            <strong>
                              {entry?.place ? entry.word : spoken}
                            </strong>
                            <small>
                              {status === "off-topic"
                                ? "Off topic"
                                : status === "unchecked"
                                  ? "Couldn’t verify"
                                  : status === "accepted" && entry
                                    ? `${entry.place ? "Place name" : (entry.cefr ?? "Topic match")} · ×${entry.multiplier.toFixed(2)}`
                                    : status === "duplicate" && entry
                                      ? `Already counted as ${entry.word}`
                                      : "Two place names counted"}
                            </small>
                          </div>
                          {status !== "unchecked" && (
                            <span
                              className={
                                milliPoints
                                  ? styles.awardedPoints
                                  : styles.zeroPoints
                              }
                            >
                              {milliPoints ? "+" : ""}
                              {formatPoints(milliPoints)} pts
                            </span>
                          )}
                        </li>
                      ),
                    )}
                  </ul>
                ) : (
                  <div className={styles.listEmpty}>
                    <div className={styles.emptyLines}>
                      <span />
                      <span />
                      <span />
                    </div>
                    <p>Checked words will appear here.</p>
                  </div>
                )}
              </div>
              {travel && (
                <div className={styles.listFooter}>
                  B1 ×1.00 · B2 ×1.20 · C1 ×1.40 · C2 ×1.60
                </div>
              )}
            </div>
          </section>
        </div>
        <footer className={styles.footer}>
          <span>SPEAKING PRACTICE</span>
          {completed && saveStatus === "saving" ? (
            <span role="status">Checking new terms…</span>
          ) : completed && saveStatus === "saved" ? (
            <span role="status">
              {finalRoundScore?.relevanceIncomplete
                ? "Round saved. Some new terms could not be checked."
                : "Round saved"}
            </span>
          ) : null}
          {completed && saveStatus === "failed" ? (
            <span className={styles.saveActions}>
              <button type="button" onClick={retrySave}>
                Save failed. Retry
              </button>
              <button type="button" onClick={reset}>
                Play again without saving
              </button>
            </span>
          ) : null}
        </footer>
      </div>
    </main>
  );
}
