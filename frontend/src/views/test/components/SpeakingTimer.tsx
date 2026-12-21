"use client";

import { apiFetch } from "@/graphql/client";

import { Play } from "lucide-react";
import { useEffect, useState } from "react";
import type { SpeakingTimerState } from "@/views/test/types";
import styles from "./speaking-screen.module.css";

export async function playSpeakingTimer(attemptId: string) {
  const response = await apiFetch(
    `/api/test/teacher/attempts/${encodeURIComponent(attemptId)}/speaking-timer`,
    { method: "POST" },
  );
  const data = (await response.json()) as {
    speakingTimer: SpeakingTimerState;
    serverTime: number;
    error?: { message?: string };
  };
  if (!response.ok)
    throw new Error(
      data.error?.message ?? "Could not start the timer. Try again.",
    );
  return data;
}

export function SpeakingTimer({
  timer,
  serverTime,
  canStart,
  onStart,
}: {
  timer: SpeakingTimerState;
  serverTime: number;
  canStart: boolean;
  onStart: () => Promise<void>;
}) {
  const [seconds, setSeconds] = useState(60);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const clockOffset = serverTime - Date.now();
    const update = () =>
      setSeconds(
        timer.deadlineAt
          ? Math.max(
              0,
              Math.min(
                60,
                Math.ceil(
                  (Date.parse(timer.deadlineAt) - Date.now() - clockOffset) /
                    1000,
                ),
              ),
            )
          : 60,
      );
    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [timer.deadlineAt, serverTime]);

  async function start() {
    setBusy(true);
    setError("");
    try {
      await onStart();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start the timer.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.timerGroup}>
      <span
        className={styles.timer}
        role="timer"
        aria-label="Speaking time remaining"
        data-finished={seconds === 0}
      >
        {`${Math.floor(seconds / 60)}`.padStart(2, "0")}:
        {`${seconds % 60}`.padStart(2, "0")}
      </span>
      {canStart && !timer.startedAt && (
        <button
          className={styles.play}
          type="button"
          aria-label="Start one-minute timer"
          title="Start one-minute timer"
          disabled={busy}
          onClick={start}
        >
          <Play size={20} aria-hidden="true" />
        </button>
      )}
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
