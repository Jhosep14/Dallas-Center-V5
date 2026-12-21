"use client";

import { apiFetch } from "@/graphql/client";

import { useCallback, useEffect, useRef, useState } from "react";
import { guestToken } from "@/views/games/shared/useGameSession";
import {
  applyRecognitionEvent,
  createRound,
  finishRound,
  NORMALIZATION_VERSION,
  ROUND_DURATION_MS,
  type Round,
} from "./core.mjs";
import { MoonshineModel, MoonshineRecognition } from "./moonshineRecognition";
import {
  travelFeedbackTerms,
  type scoreTravelRound,
} from "./travelScoring.mjs";

type RecognitionResult = {
  isFinal: boolean;
  [index: number]: { transcript: string };
};
type RecognitionEvent = {
  resultIndex: number;
  results: { length: number; [index: number]: RecognitionResult };
};
type RecognitionError = { error: string; message?: string };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionError) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  abort: () => void;
  finish?: () => Promise<RecognitionEvent | null>;
  setDeadline?: (deadline: number) => void;
  onprogress?: ((fraction: number) => void) | null;
};
type RecognitionConstructor = new (model: MoonshineModel) => Recognition;
type Phase =
  "ready" | "preparing" | "listening" | "finishing" | "completed" | "error";
type SaveStatus = "none" | "saving" | "saved" | "failed";
type SavedRoundScore = {
  id: string;
  scoring: ReturnType<typeof scoreTravelRound>;
  relevanceIncomplete: boolean;
};
type SavePayload = {
  id: string;
  topicId: string;
  requestId: string;
  deviceToken: string;
  segments: Round["segments"];
  elapsedMs: number;
  endReason: string;
  normalizationVersion: string;
};

function speechConstructor(): RecognitionConstructor | undefined {
  return typeof window !== "undefined" && typeof Worker !== "undefined"
    ? MoonshineRecognition
    : undefined;
}

export function useWordAssociation(ownerId = "guest", turboPreview = false) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [round, setRound] = useState<Round | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("none");
  const [roundScore, setRoundScore] = useState<SavedRoundScore | null>(null);
  const [modelProgress, setModelProgress] = useState<number | null>(null);
  const [modelState, setModelState] = useState<"loading" | "ready" | "error">(
    "loading",
  );
  const phaseRef = useRef<Phase>("ready");
  const roundRef = useRef<Round | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const modelRef = useRef<MoonshineModel | null>(null);
  const recognitionEpoch = useRef(0);
  const generation = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const restartRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preparationRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);
  const sessionRef = useRef<{
    requestId: string;
    deviceToken: string;
    authorized: boolean;
    ownerId: string;
  } | null>(null);
  const savePayloadRef = useRef<SavePayload | null>(null);

  const updatePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    if (mounted.current) setPhase(next);
  }, []);
  const updateRound = useCallback((next: Round | null) => {
    roundRef.current = next;
    if (mounted.current) setRound(next);
  }, []);
  const clearTimers = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (restartRef.current) clearTimeout(restartRef.current);
    if (preparationRef.current) clearTimeout(preparationRef.current);
    timerRef.current = null;
    restartRef.current = null;
    preparationRef.current = null;
  }, []);

  const save = useCallback(async (payload: SavePayload) => {
    savePayloadRef.current = payload;
    if (mounted.current) setSaveStatus("saving");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const response = await apiFetch("/api/word-association/results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Unable to save this round.");
      const result = (await response.json()) as SavedRoundScore;
      if (mounted.current && savePayloadRef.current?.id === payload.id) {
        if (result?.id === payload.id && result.scoring) setRoundScore(result);
        setSaveStatus("saved");
      }
    } catch {
      if (mounted.current && savePayloadRef.current?.id === payload.id)
        setSaveStatus("failed");
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  const stop = useCallback(
    (
      reason:
        "timeout" | "stopped" | "interrupted" | "recognition-error" = "stopped",
    ) => {
      if (phaseRef.current !== "listening" || !roundRef.current) return;
      const stopTime = Math.min(performance.now(), roundRef.current.deadline);
      updatePhase("finishing");
      clearTimers();
      const recognizer = recognitionRef.current;
      let finished = false;
      const complete = (event: RecognitionEvent | null) => {
        if (finished || !roundRef.current) return;
        finished = true;
        const current = roundRef.current;
        const withFinal = event
          ? applyRecognitionEvent(
              current,
              recognitionEpoch.current,
              event,
              Math.min(stopTime, current.deadline - 0.001),
              (text) => travelFeedbackTerms(text, current.topicId),
            )
          : current;
        const completed = finishRound(withFinal, reason, stopTime);
        updatePhase("completed");
        updateRound(completed);
        generation.current += 1;
        recognitionRef.current = null;
        try {
          recognizer?.abort();
        } catch {
          /* already closed */
        }
        const session = sessionRef.current;
        sessionRef.current = null;
        if (session?.authorized)
          void save({
            id: completed.id,
            topicId: completed.topicId,
            requestId: session.requestId,
            deviceToken: session.deviceToken,
            segments: completed.segments,
            elapsedMs: completed.elapsedMs ?? 0,
            endReason: reason,
            normalizationVersion: NORMALIZATION_VERSION,
          });
      };
      if (!recognizer?.finish) {
        complete(null);
        return;
      }
      const limit = setTimeout(() => complete(null), 5000);
      void recognizer
        .finish()
        .then((event) => {
          clearTimeout(limit);
          complete(event);
        })
        .catch(() => {
          clearTimeout(limit);
          complete(null);
        });
    },
    [clearTimers, save, updatePhase, updateRound],
  );

  const start = useCallback(
    (topicId: string) => {
      if (!["ready", "completed", "error"].includes(phaseRef.current)) return;
      const Constructor = speechConstructor();
      if (!Constructor) {
        setError(
          "Local speech recognition is not available in this browser. Try the latest Chrome or Edge on a computer.",
        );
        updatePhase("error");
        return;
      }
      const currentGeneration = ++generation.current;
      clearTimers();
      updateRound(null);
      savePayloadRef.current = null;
      setSaveStatus("none");
      setRoundScore(null);
      setError(null);
      updatePhase("preparing");
      let session;
      try {
        session =
          sessionRef.current?.ownerId === ownerId
            ? sessionRef.current
            : {
                requestId: crypto.randomUUID(),
                deviceToken: guestToken(),
                authorized: false,
                ownerId,
              };
        sessionRef.current = session;
      } catch {
        setError(
          "Your browser could not start a game session. Enable site storage and try again.",
        );
        updatePhase("error");
        return;
      }
      const roundId = crypto.randomUUID();
      let epoch = 0;
      let restarts = 0;
      let lastError = "";
      let recognitionStartedAt = 0;
      const fail = (message: string) => {
        if (generation.current !== currentGeneration) return;
        if (phaseRef.current === "listening") {
          setError(message);
          stop("recognition-error");
          return;
        }
        if (phaseRef.current === "finishing") {
          setError(message);
          recognitionRef.current?.abort();
          return;
        }
        clearTimers();
        generation.current += 1;
        updatePhase("error");
        setError(message);
        try {
          recognitionRef.current?.abort();
        } catch {
          /* already closed */
        }
        recognitionRef.current = null;
      };
      const beginRecognition = () => {
        if (generation.current !== currentGeneration) return;
        const recognizer = new Constructor(
          (modelRef.current ??= new MoonshineModel(turboPreview)),
        );
        const currentEpoch = ++epoch;
        recognitionEpoch.current = currentEpoch;
        recognitionRef.current = recognizer;
        recognizer.lang = "en-US";
        recognizer.continuous = true;
        recognizer.interimResults = true;
        recognizer.onprogress = (fraction) => {
          if (generation.current === currentGeneration && mounted.current)
            setModelProgress(fraction);
        };
        recognizer.onstart = () => {
          if (
            generation.current !== currentGeneration ||
            recognitionRef.current !== recognizer
          )
            return;
          recognitionStartedAt = performance.now();
          if (phaseRef.current === "listening") return;
          void (async () => {
            try {
              if (!session.authorized) {
                const response = await apiFetch("/api/usage/start", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    gameId: "word-association",
                    requestId: session.requestId,
                    deviceToken: session.deviceToken,
                  }),
                });
                const payload = (await response.json()) as {
                  allowed?: boolean;
                  error?: string;
                };
                if (!response.ok || !payload.allowed)
                  throw new Error(
                    payload.error || "Your game session could not be started.",
                  );
                session.authorized = true;
              }
              if (
                generation.current !== currentGeneration ||
                phaseRef.current !== "preparing"
              )
                return;
              if (preparationRef.current) clearTimeout(preparationRef.current);
              const started = createRound(roundId, topicId, performance.now());
              recognizer.setDeadline?.(started.deadline);
              updateRound(started);
              updatePhase("listening");
              timerRef.current = setInterval(() => {
                const current = roundRef.current;
                if (!current || phaseRef.current !== "listening") return;
                const now = performance.now();
                if (now >= current.deadline) {
                  stop("timeout");
                  return;
                }
                updateRound({
                  ...current,
                  remainingMs: Math.max(0, current.deadline - now),
                  recent: current.recent.filter((item) => now - item.at < 6000),
                });
              }, 150);
            } catch (caught) {
              fail(
                caught instanceof Error
                  ? caught.message
                  : "Your game session could not be started.",
              );
            }
          })();
        };
        recognizer.onresult = (event) => {
          if (
            generation.current !== currentGeneration ||
            recognitionRef.current !== recognizer ||
            phaseRef.current !== "listening" ||
            !roundRef.current
          )
            return;
          const now = performance.now();
          if (now >= roundRef.current.deadline) {
            stop("timeout");
            return;
          }
          restarts = 0;
          updateRound(
            applyRecognitionEvent(
              roundRef.current,
              currentEpoch,
              event,
              now,
              (text) => travelFeedbackTerms(text, topicId),
            ),
          );
        };
        recognizer.onerror = (event) => {
          if (
            generation.current !== currentGeneration ||
            recognitionRef.current !== recognizer
          )
            return;
          lastError = event.error;
          if (event.error === "no-speech" || event.error === "aborted") return;
          const message =
            event.error === "not-allowed" ||
            event.error === "service-not-allowed"
              ? "Microphone permission was denied. Allow microphone access in your browser and try again."
              : event.error === "audio-capture"
                ? "No microphone was found. Connect a microphone and try again."
                : event.error === "network"
                  ? "Speech recognition lost its connection. Check your internet and try again."
                  : event.error === "local-recognition" && event.message
                    ? event.message
                    : "Speech recognition stopped unexpectedly. Please try again.";
          fail(message);
        };
        recognizer.onend = () => {
          if (
            generation.current !== currentGeneration ||
            recognitionRef.current !== recognizer
          )
            return;
          recognitionRef.current = null;
          if (phaseRef.current === "preparing") {
            fail(
              "Speech recognition did not start. Check your microphone and try again.",
            );
            return;
          }
          if (phaseRef.current !== "listening") return;
          if (
            roundRef.current &&
            performance.now() >= roundRef.current.deadline
          ) {
            stop("timeout");
            return;
          }
          // Browsers may routinely end listening during a quiet period. Only
          // count rapid failures; a normal listening interval resets the guard.
          restarts =
            performance.now() - recognitionStartedAt < 1000 ? restarts + 1 : 0;
          if (restarts >= 3 || (lastError && lastError !== "no-speech")) {
            fail("Speech recognition stopped. Your words have been kept.");
            return;
          }
          lastError = "";
          restartRef.current = setTimeout(beginRecognition, 300);
        };
        try {
          recognizer.start();
        } catch {
          fail(
            "Speech recognition could not start. Check your microphone and try again.",
          );
        }
      };
      preparationRef.current = setTimeout(() => {
        fail(
          "Loading the local speech model took too long. Check your connection and try again.",
        );
        modelRef.current?.dispose();
        if (mounted.current) setModelState("error");
      }, 300_000);
      beginRecognition();
    },
    [clearTimers, ownerId, stop, turboPreview, updatePhase, updateRound],
  );

  const reset = useCallback(() => {
    if (phaseRef.current === "listening") return;
    clearTimers();
    generation.current += 1;
    savePayloadRef.current = null;
    updateRound(null);
    setError(null);
    setSaveStatus("none");
    updatePhase("ready");
  }, [clearTimers, updatePhase, updateRound]);

  useEffect(() => {
    mounted.current = true;
    const model = new MoonshineModel(turboPreview);
    modelRef.current = model;
    model.onprogress = (fraction) => {
      if (mounted.current) setModelProgress(fraction);
    };
    model.onstate = (state) => {
      if (!mounted.current) return;
      if (state === "loading") setModelProgress(null);
      setModelState(state);
    };
    void model.prepare().catch((caught: unknown) => {
      if (!mounted.current || modelRef.current !== model) return;
      setModelState("error");
      setError(
        caught instanceof Error
          ? caught.message
          : "The speech model could not load. Press the microphone to try again.",
      );
    });
    const hidden = () => {
      if (!document.hidden) return;
      if (phaseRef.current === "listening") {
        stop("interrupted");
        return;
      }
      if (phaseRef.current === "preparing") {
        generation.current += 1;
        clearTimers();
        updatePhase("error");
        setError(
          "The microphone was stopped because you left this tab. Try again when you return.",
        );
        try {
          recognitionRef.current?.abort();
        } catch {
          /* already closed */
        }
        recognitionRef.current = null;
      }
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
      if (phaseRef.current === "listening") stop("interrupted");
      mounted.current = false;
      generation.current += 1;
      clearTimers();
      try {
        recognitionRef.current?.abort();
      } catch {
        /* already closed */
      }
      recognitionRef.current = null;
      modelRef.current = null;
      model.dispose();
    };
  }, [clearTimers, stop, turboPreview, updatePhase]);

  return {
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
    retrySave: () => {
      if (savePayloadRef.current) void save(savePayloadRef.current);
    },
    duration: ROUND_DURATION_MS,
  };
}
