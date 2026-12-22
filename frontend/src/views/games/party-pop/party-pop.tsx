"use client";

import { apiFetch } from "@/graphql/client";

import {
  Check,
  CircleHelp,
  Grid2X2,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
} from "react";
import { useAccount } from "@/views/components/AccountProvider";
import { guestToken } from "@/views/games/shared/useGameSession";
import { GameLevelSelect } from "@/views/games/components/GameLevelPicker";
import {
  BANDS,
  canPlay,
  nextSetIndex,
  PAIR_REPETITIONS,
  PAIRS_PER_SET,
  PARTY_POP_MINIMUM_LEVEL,
  roundScore,
  WORDS_PER_WAVE,
  type Balloon,
  type BandId,
  type Round,
} from "./core.mjs";
import {
  activeIds,
  gameReducer,
  initialGameState,
  OVERFLOW_GRACE_MS,
  ROUND_DURATION_MS,
} from "./engine.mjs";
import styles from "./party-pop.module.css";
import setRevision from "./set-revision.json";
import { useBalloonMotion } from "./useBalloonMotion";

type Progress = { completed: number[]; best: number };
const emptyProgress = (): Progress => ({ completed: [], best: 0 });
const MATCHES_PER_ROUND = PAIRS_PER_SET * PAIR_REPETITIONS;
const ROUND_MINUTES = ROUND_DURATION_MS / 60_000;

function readProgress(
  key: string,
  total: number,
  replacedIndexes: readonly number[],
): Progress {
  try {
    const value = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!value || !Array.isArray(value.completed)) return emptyProgress();
    const staleIndexes =
      value.setRevision === setRevision.version ? [] : replacedIndexes;
    return {
      completed: [
        ...new Set<number>(
          value.completed.filter(
            (n: unknown) =>
              typeof n === "number" &&
              Number.isInteger(n) &&
              n >= 0 &&
              n < total &&
              !staleIndexes.includes(n),
          ),
        ),
      ],
      best: Number.isFinite(value.best)
        ? Math.max(0, Math.min(roundScore(MATCHES_PER_ROUND), value.best))
        : 0,
    };
  } catch {
    return emptyProgress();
  }
}

function FitWord({ word }: { word: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const element = ref.current;
    const body = element?.parentElement;
    if (!element || !body) return;
    const fit = () => {
      element.style.removeProperty("--fit-word-size");
      const padding = getComputedStyle(body);
      const available =
        body.clientWidth -
        parseFloat(padding.paddingLeft) -
        parseFloat(padding.paddingRight) -
        2;
      const naturalWidth = element.scrollWidth;
      if (available > 0 && naturalWidth > available) {
        const baseSize = parseFloat(getComputedStyle(element).fontSize);
        const size =
          Math.floor(((baseSize * available) / naturalWidth) * 10) / 10;
        element.style.setProperty("--fit-word-size", `${size}px`);
      }
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(body);
    return () => observer.disconnect();
  }, [word]);
  return (
    <span
      ref={ref}
      className={`${styles.word} ${word.length > 9 ? styles.longWord : ""}`}
    >
      {word}
    </span>
  );
}

function BalloonShape({
  word,
  color,
  small = false,
}: {
  word: string;
  color: "blue" | "pink";
  small?: boolean;
}) {
  return (
    <span
      className={`${styles.balloonShape} ${styles[color]} ${small ? styles.sampleShape : ""}`}
    >
      <span className={styles.balloonBody}>
        <FitWord word={word} />
      </span>
      <span className={styles.knot} />
      <svg
        className={styles.string}
        viewBox="0 0 28 60"
        fill="none"
        aria-hidden="true"
      >
        <path d="M14 0C30 17-2 28 12 43c5 5 6 10 2 17" />
      </svg>
    </span>
  );
}

export function PartyPopGame({ preview = false }: { preview?: boolean }) {
  const { session, openAuth } = useAccount();
  // Account changes unmount the private round and its browser progress.
  return (
    <PartyPopSession
      key={`v2:${session?.id ?? "guest"}:${session?.level ?? "guest"}:${preview}`}
      session={session}
      preview={preview}
      openAuth={openAuth}
    />
  );
}

function PartyPopSession({
  session,
  preview,
  openAuth,
}: {
  session: ReturnType<typeof useAccount>["session"];
  preview: boolean;
  openAuth: () => void;
}) {
  const [bandId, setBandId] = useState<BandId>("pre-intermediate");
  const [state, dispatch] = useReducer(
    gameReducer,
    undefined,
    initialGameState,
  );
  const [motion, setMotion] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const [progress, setProgress] = useState<Progress>(emptyProgress);
  const [storageIssue, setStorageIssue] = useState(false);
  const [roundOwner, setRoundOwner] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const instruction = useRef<HTMLHeadingElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const balloonRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const requestRef = useRef<AbortController | null>(null);
  const savedRound = useRef<number | null>(null);
  const usageRequest = useRef<string | null>(null);
  const band = BANDS.find((item) => item.id === bandId)!;
  const access = { preview, developer: session?.role === "admin" };
  const unlocked = canPlay(bandId, session?.level, access);
  const progressKey = `dallas:party-pop:v2:${preview ? "preview" : (session?.id ?? "guest")}:${bandId}`;
  const replacedIndexes: readonly number[] =
    setRevision.replaced_indexes[bandId];
  const round = state.round;
  const score = roundScore(state.matches.length, state.errors, state.hints);
  const playing = state.phase === "playing";
  const completed = state.phase === "complete";
  const lost = state.phase === "lost";
  const paused = state.phase === "paused";
  const inRound = playing || paused;
  const finished = completed || lost;
  const active = activeIds(state);
  const overflowAt = state.overflowAt;
  const blocked = overflowAt !== null;
  const timeToClear = blocked ? Math.max(0, overflowAt - state.elapsed) : 0;
  const secondsLeft = Math.ceil((ROUND_DURATION_MS - state.elapsed) / 1000);
  const minutesLeft = Math.floor(secondsLeft / 60);
  const clock = `${minutesLeft}:${String(secondsLeft % 60).padStart(2, "0")}`;
  const timedOut = lost && secondsLeft === 0;
  const selected = round?.balloons.find((item) => item.id === state.selected);
  const oppositeCount = state.matches.filter(
    (match) => match.group === "opposites",
  ).length;
  const relatedCount = state.matches.length - oppositeCount;
  const reviewPairs =
    round && completed
      ? [
          ...new Map(
            state.matches.map(({ a, b, group }) => {
              const words = [a, b]
                .map(
                  (id) =>
                    round.balloons.find((balloon) => balloon.id === id)!.word,
                )
                .sort();
              const key = words.join("\0");
              return [key, { id: key, group, words }] as const;
            }),
          ).values(),
        ]
      : (round?.pairs ?? []);

  const wave = Math.max(1, Math.ceil(state.cursor / WORDS_PER_WAVE));
  const planArrivals = useBalloonMotion(
    fieldRef,
    balloonRefs,
    state.visible,
    state.matched,
    state.arrivals,
    inRound,
    playing,
    motion,
  );

  useEffect(() => {
    // The saved progress belongs to the selected account and difficulty only.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setProgress(readProgress(progressKey, band.count, replacedIndexes));
  }, [progressKey, band.count, replacedIndexes]);

  useEffect(() => () => requestRef.current?.abort(), []);

  useEffect(() => {
    if (!playing) return;
    let previous = performance.now();
    const resetClock = () => {
      previous = performance.now();
    };
    document.addEventListener("visibilitychange", resetClock);
    const timer = window.setInterval(() => {
      const now = performance.now();
      if (!document.hidden)
        dispatch({
          type: "tick",
          delta: now - previous,
          arrivals: planArrivals(),
        });
      previous = now;
    }, 100);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", resetClock);
    };
  }, [planArrivals, playing]);

  useEffect(() => {
    if (!state.recentPop.length) return;
    const timer = window.setTimeout(() => dispatch({ type: "clear-pop" }), 400);
    return () => window.clearTimeout(timer);
  }, [state.popSerial, state.recentPop.length]);

  useEffect(() => {
    if (finished) heading.current?.focus();
    else if (playing && state.matched.length === 0)
      instruction.current?.focus();
    else if (playing && state.matched.length > 0) {
      const focused = document.activeElement as HTMLButtonElement | null;
      if (focused?.disabled || focused === document.body) {
        const next = round?.balloons.find(
          (item) => balloonRefs.current[item.id]?.disabled === false,
        );
        if (next) balloonRefs.current[next.id]?.focus();
      }
    }
  }, [finished, playing, round, state.matched]);

  useEffect(() => {
    if (!completed || !round || savedRound.current === roundOwner) return;
    savedRound.current = roundOwner;
    if (session)
      void apiFetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          game: "party-pop",
          level: session.level,
          block: 1,
          completedSetIdsByBlock: { "1": [String(round.index)] },
          attempt: {
            setId: String(round.index),
            block: 1,
            correct: state.matches.length,
            total: MATCHES_PER_ROUND,
          },
        }),
      }).catch(() => undefined);
    const previous = readProgress(progressKey, band.count, replacedIndexes);
    const next = {
      completed: [...new Set([...previous.completed, round.index])],
      best: Math.max(previous.best, score),
    };
    setProgress(next);
    try {
      localStorage.setItem(
        progressKey,
        JSON.stringify({ ...next, setRevision: setRevision.version }),
      );
    } catch {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStorageIssue(true);
    }
  }, [
    completed,
    round,
    roundOwner,
    progressKey,
    band.count,
    replacedIndexes,
    score,
    session,
    state.matches.length,
  ]);

  async function start(replay = false) {
    if (round && !access.developer) {
      dispatch({
        type: "failed",
        message:
          "You have played Party Pop today. Come back tomorrow for your next round.",
      });
      return;
    }
    if (!unlocked || state.phase === "loading") return;
    if (round) usageRequest.current = null;
    setShowHelp(false);
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const existing = readProgress(progressKey, band.count, replacedIndexes);
    const index =
      existing.completed.length === band.count
        ? 0
        : nextSetIndex(band.count, existing.completed);
    dispatch({ type: "loading" });
    try {
      usageRequest.current ??= crypto.randomUUID();
      const authorization = await apiFetch("/api/usage/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          gameId: "party-pop",
          requestId: usageRequest.current,
          deviceToken: guestToken(),
        }),
      });
      const granted = await authorization.json();
      if (!authorization.ok || !granted.allowed)
        throw new Error(granted.error || "Your daily play is unavailable.");
      const response = await apiFetch(
        `/api/party-pop/round?band=${bandId}&set=${index}${preview ? "&preview=1" : ""}`,
        { cache: "no-store", signal: controller.signal },
      );
      const payload = (await response.json()) as {
        round?: Round;
        error?: string;
      };
      if (!response.ok || !payload.round)
        throw new Error(
          payload.error ?? "The balloons could not load. Please try again.",
        );
      if (controller.signal.aborted) return;
      setRoundOwner((value) => value + 1);
      dispatch({ type: "loaded", round: payload.round });
    } catch (error) {
      if (controller.signal.aborted) return;
      dispatch({
        type: "failed",
        message:
          error instanceof Error
            ? error.message
            : "The balloons could not load. Please try again.",
      });
    }
  }

  function leaveRound() {
    requestRef.current?.abort();
    dispatch({ type: "reset" });
  }

  function togglePause() {
    if (!inRound) {
      setMotion(!motion);
      return;
    }
    if (paused) setShowHelp(false);
    dispatch({ type: "pause" });
  }

  function toggleHelp() {
    if (!showHelp && playing) dispatch({ type: "pause" });
    setShowHelp(!showHelp);
  }

  const prompt = selected ? (
    <>
      Find{" "}
      {selected.group === "opposites"
        ? "the opposite of"
        : "a related adjective for"}{" "}
      <strong>{selected.word}</strong>
    </>
  ) : (
    <>
      Pop pairs. <span>Make room.</span>
    </>
  );

  return (
    <main
      lang="en"
      className={`${styles.page} ${!motion ? styles.still : ""}`}
      data-party-pop
      data-in-round={inRound || undefined}
    >
      <div className={styles.content}>
        <header className={styles.topbar} data-lobby={!round || undefined}>
          <Link href="/games" className={styles.libraryLink}>
            <Grid2X2 size={17} aria-hidden="true" /> Game library
          </Link>
          {round && (
            <Image
              className={styles.smallLogo}
              src="/games/party-pop/logo.webp"
              alt="Party Pop"
              width={535}
              height={291}
              unoptimized
            />
          )}
          <div className={styles.topActions}>
            <button
              className={styles.iconButton}
              aria-label={
                inRound
                  ? paused
                    ? "Resume game"
                    : "Pause game"
                  : motion
                    ? "Reduce balloon motion"
                    : "Enable balloon motion"
              }
              aria-pressed={inRound ? paused : !motion}
              onClick={togglePause}
            >
              {(inRound ? !paused : motion) ? (
                <Pause size={18} />
              ) : (
                <Play size={18} />
              )}
            </button>
            {round ? (
              <button
                className={styles.iconButton}
                aria-label="How to play"
                aria-expanded={showHelp}
                aria-controls={showHelp ? "party-pop-help" : undefined}
                onClick={toggleHelp}
              >
                <CircleHelp size={19} />
              </button>
            ) : (
              <GameLevelSelect
                className={styles.levelPicker}
                label="DIFFICULTY"
                ariaLabel="Choose difficulty"
                value={bandId}
                options={BANDS.map((item) => {
                  const allowed = canPlay(item.id, session?.level, access);
                  return {
                    value: item.id,
                    label: `${item.name} · ${item.unlock}${allowed ? "" : " (locked)"}`,
                    disabled: !allowed,
                  };
                })}
                disabled={state.phase === "loading" || !unlocked}
                onChange={(value) => {
                  setBandId(value);
                  dispatch({ type: "reset" });
                }}
              />
            )}
          </div>
        </header>

        {round && showHelp && (
          <section
            className={styles.help}
            id="party-pop-help"
            aria-label="How to play"
          >
            <div>
              <h2>How to play</h2>
              <p>
                Tap two pink balloons with opposite meanings or two light blue
                balloons with similar meanings. Pop every pair in{" "}
                {ROUND_MINUTES} minutes and keep the entrance clear as the
                balloons rise.
              </p>
              <p>
                Each match earns 100 points. A wrong attempt costs 10 and a hint
                costs 25. Use Tab and Enter to match with the keyboard. Escape
                clears your selection.
              </p>
            </div>
            <button
              className={styles.iconButton}
              aria-label="Close instructions"
              onClick={() => setShowHelp(false)}
            >
              <X size={18} />
            </button>
          </section>
        )}

        {!round && (
          <section
            className={styles.lobby}
            aria-labelledby="party-pop-instructions"
          >
            <div className={styles.brand}>
              <Image
                className={styles.logo}
                src="/games/party-pop/logo.webp"
                alt="Party Pop"
                width={535}
                height={291}
                priority
                unoptimized
              />
              <h1 id="party-pop-instructions">How to play</h1>
              <p>Tap two balloons of the same color to match their words.</p>
            </div>
            <div className={styles.examples}>
              <figure className={styles.demonstration}>
                <div className={styles.sampleBalloons}>
                  <BalloonShape word="poor" color="pink" small />
                  <BalloonShape word="wealthy" color="pink" small />
                </div>
                <figcaption className={styles.exampleCaption}>
                  <strong>Pink balloons</strong>
                  <span>Words with opposite meanings.</span>
                </figcaption>
              </figure>
              <figure className={styles.demonstration}>
                <div className={styles.sampleBalloons}>
                  <BalloonShape word="clean" color="blue" small />
                  <BalloonShape word="spotless" color="blue" small />
                </div>
                <figcaption className={styles.exampleCaption}>
                  <strong>Light blue balloons</strong>
                  <span>Words with similar meanings.</span>
                </figcaption>
              </figure>
            </div>
            <div className={styles.startArea}>
              <p>
                Clear every pair in <strong>{ROUND_MINUTES} minutes</strong>.
                You lose if time runs out or the balloons block the entrance.
              </p>
              <button
                className={styles.primary}
                disabled={state.phase === "loading" || (!!session && !unlocked)}
                onClick={() => (unlocked ? void start() : openAuth())}
              >
                {state.phase === "loading" ? (
                  "Filling the balloons…"
                ) : !session && !preview ? (
                  "Sign in to play"
                ) : (
                  <>
                    Let’s pop{" "}
                    <Play size={17} fill="currentColor" aria-hidden="true" />
                  </>
                )}
              </button>
              {!unlocked && (
                <p className={styles.accessNote}>
                  Party Pop is available from {PARTY_POP_MINIMUM_LEVEL}.
                </p>
              )}
              {state.feedback === "error" && (
                <p className={styles.loadError} role="alert">
                  {state.message}
                </p>
              )}
            </div>
          </section>
        )}

        {round && inRound && (
          <section
            className={styles.game}
            aria-label={`${band.name} round`}
            onKeyDown={(event) => {
              if (event.key === "Escape") dispatch({ type: "clear" });
            }}
          >
            <div className={styles.hud}>
              <div className={styles.roundLabel}>
                <strong>{band.name}</strong>
                <span>
                  Set {round.index + 1} / {round.total} · Wave {wave}/
                  {PAIR_REPETITIONS}
                </span>
              </div>
              <div className={styles.score}>
                <span>Score</span>
                <strong>{score}</strong>
              </div>
              <div
                className={styles.roundTimer}
                data-urgent={secondsLeft <= 15}
              >
                <span>Time left</span>
                <strong
                  role="timer"
                  aria-label={`${minutesLeft} minutes ${secondsLeft % 60} seconds remaining`}
                >
                  {clock}
                </strong>
              </div>
              <div
                className={styles.roundProgress}
                aria-label={`${state.matches.length} of ${MATCHES_PER_ROUND} pairs matched`}
              >
                <span>
                  {state.matches.length}
                  <small> / {MATCHES_PER_ROUND}</small>
                </span>
                <span>pairs popped</span>
              </div>
            </div>
            <div className={styles.pressure} data-danger={blocked}>
              <span>
                In play <strong>{active.length}</strong>
              </span>
              {blocked && (
                <div
                  className={styles.spaceMeter}
                  role="progressbar"
                  aria-label="Time left to clear the entrance"
                  aria-valuemin={0}
                  aria-valuemax={OVERFLOW_GRACE_MS}
                  aria-valuenow={timeToClear}
                >
                  <span
                    style={{
                      width: `${(timeToClear / OVERFLOW_GRACE_MS) * 100}%`,
                    }}
                  />
                </div>
              )}
              <span role={blocked ? "alert" : undefined}>
                {blocked
                  ? "Entry blocked. Pop a pair!"
                  : `${state.cursor}/${round.spawnOrder.length} released`}
              </span>
            </div>
            <div
              className={styles.instruction}
              role="status"
              aria-live="polite"
              aria-atomic="true"
            >
              <h1 ref={instruction} tabIndex={-1}>
                {prompt}
              </h1>
              <p>
                {selected ? (
                  <>
                    Find its{" "}
                    <strong>
                      {selected.color === "pink" ? "pink" : "light blue"}
                    </strong>{" "}
                    partner · {selected.topic}
                  </>
                ) : (
                  <>
                    <span className={styles.pinkLegend}>Pink: opposites</span>
                    <span className={styles.blueLegend}>
                      Light blue: related
                    </span>
                  </>
                )}
              </p>
            </div>
            <div
              ref={fieldRef}
              className={styles.balloonField}
              data-blocked={blocked}
              aria-label="Rising word balloons"
            >
              {[...active, ...state.recentPop].map((id) => {
                const balloon: Balloon = round.balloons.find(
                  (item) => item.id === id,
                )!;
                const popped = state.matched.includes(id);
                return (
                  <button
                    key={balloon.id}
                    ref={(element) => {
                      balloonRefs.current[balloon.id] = element;
                    }}
                    className={`${styles.balloon} ${popped ? styles.popped : ""} ${state.selected === balloon.id ? styles.selected : ""} ${state.hintIds.includes(balloon.id) ? styles.hinted : ""} ${state.wrongId === balloon.id ? styles.wrong : ""}`}
                    aria-label={`${balloon.word}, ${balloon.color === "pink" ? "pink, opposites" : "light blue, related"} balloon`}
                    aria-pressed={state.selected === balloon.id}
                    disabled={popped || paused}
                    aria-hidden={popped || undefined}
                    onClick={() => dispatch({ type: "select", id: balloon.id })}
                  >
                    <BalloonShape word={balloon.word} color={balloon.color} />
                    {state.selected === balloon.id && (
                      <span className={styles.selectionCheck}>
                        <Check size={15} />
                      </span>
                    )}
                    {popped && (
                      <span className={styles.popBurst} aria-hidden="true">
                        <Sparkles />
                      </span>
                    )}
                  </button>
                );
              })}
              {!active.length && (
                <p className={styles.incoming}>The next balloons are rising…</p>
              )}
              {paused && (
                <div className={styles.pauseOverlay}>
                  <h2>Party paused</h2>
                  <button className={styles.primary} onClick={togglePause}>
                    Resume <Play size={16} />
                  </button>
                </div>
              )}
            </div>
            <div
              className={styles.feedback}
              data-tone={state.feedback}
              role="status"
              aria-live={state.message ? "polite" : "off"}
              aria-atomic="true"
            >
              {state.message ||
                (selected
                  ? "Its partner may still be rising. Keep watching."
                  : "Pop pairs to keep the entrance clear.")}
            </div>
            <footer className={styles.gameFooter}>
              <div className={styles.matchCounts}>
                <span>
                  Opposites{" "}
                  <strong>
                    {oppositeCount}/{MATCHES_PER_ROUND / 2}
                  </strong>
                </span>
                <span>
                  Related{" "}
                  <strong>
                    {relatedCount}/{MATCHES_PER_ROUND / 2}
                  </strong>
                </span>
                <span>
                  Errors <strong>{state.errors}</strong>
                </span>
              </div>
              <div className={styles.roundActions}>
                <button
                  className={styles.textButton}
                  disabled={state.hintIds.length > 0 || paused}
                  onClick={() => dispatch({ type: "hint" })}
                >
                  <Lightbulb size={16} /> Hint <span>−25</span>
                </button>
                <button className={styles.textButton} onClick={leaveRound}>
                  Change difficulty
                </button>
              </div>
            </footer>
          </section>
        )}

        {round && finished && (
          <section className={styles.result} aria-labelledby="party-pop-result">
            <div className={styles.resultMark}>
              <Sparkles size={34} aria-hidden="true" />
            </div>
            <h1 id="party-pop-result" ref={heading} tabIndex={-1}>
              {timedOut ? "Time’s up!" : lost ? "Party’s over!" : "All popped!"}
            </h1>
            <p>
              {timedOut
                ? "The two-minute round ended before you cleared every pair."
                : lost
                  ? "There wasn’t room for the next arrival. Pop pairs sooner to make room."
                  : `You made all ${MATCHES_PER_ROUND} matches.`}
            </p>
            <div className={styles.resultStats}>
              <div>
                <strong>{score}</strong>
                <span>points</span>
              </div>
              <div>
                <strong>{state.errors}</strong>
                <span>errors</span>
              </div>
              <div>
                <strong>{state.hints}</strong>
                <span>hints</span>
              </div>
              <div>
                <strong>{progress.best}</strong>
                <span>best in this tier</span>
              </div>
            </div>
            <div className={styles.reviewGroups}>
              {(["opposites", "related"] as const).map((group) => (
                <div key={group}>
                  <h2>
                    {group === "opposites" ? "Opposite pairs" : "Related pairs"}
                  </h2>
                  <ul>
                    {reviewPairs
                      .filter((pair) => pair.group === group)
                      .map(({ id, words }) => (
                        <li key={id}>
                          {!lost && <Check size={15} aria-hidden="true" />}
                          <span>
                            {words[0]}{" "}
                            <span className={styles.pairDivider}>
                              {group === "opposites" ? "↔" : "≈"}
                            </span>{" "}
                            {words[1]}
                          </span>
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
            </div>
            <div className={styles.resultActions}>
              <button
                className={styles.primary}
                onClick={() => void start(lost)}
              >
                {lost ? "Try again" : "Next set"}{" "}
                <Play size={16} fill="currentColor" />
              </button>
              {!lost && (
                <button
                  className={styles.secondary}
                  onClick={() => void start(true)}
                >
                  <RotateCcw size={16} /> Replay set
                </button>
              )}
            </div>
            <button className={styles.textButton} onClick={leaveRound}>
              Change difficulty
            </button>
            <p className={styles.progressNote}>
              {lost ? (
                `Make all ${MATCHES_PER_ROUND} matches to complete this set.`
              ) : (
                <>
                  {progress.completed.length} / {band.count} sets completed ·
                  Progress saved on this browser
                </>
              )}
            </p>
            {progress.completed.length === band.count && (
              <p className={styles.cycleNote}>
                You’ve completed every set in this tier. Next set starts a
                review from the beginning.
              </p>
            )}
            {storageIssue && (
              <p className={styles.loadError} role="status">
                Your browser could not save this result. You can keep playing.
              </p>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
