"use client";

import { apiFetch } from "@/graphql/client";

import { ArrowLeft } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { SerializedAttempt } from "@/views/test/types";
import { playSpeakingTimer, SpeakingTimer } from "./SpeakingTimer";
import styles from "./speaking-screen.module.css";

export function SpeakingScreen({
  attempt,
  canStartTimer,
  onReturn,
}: {
  attempt: SerializedAttempt;
  canStartTimer: boolean;
  onReturn: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [live, setLive] = useState(attempt);
  const [connectionError, setConnectionError] = useState("");
  const picture = live.assets.find((asset) => asset.kind === "image");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout>;
    const controller = new AbortController();
    const prefix = attempt.isPreview ? "preview/" : "";
    async function poll() {
      try {
        const response = await apiFetch(
          `/api/test/${prefix}attempts/${encodeURIComponent(attempt.id)}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!response.ok)
          throw new Error("Timer connection lost. Reconnecting…");
        const data = (await response.json()) as { attempt: SerializedAttempt };
        if (!cancelled) {
          setLive(data.attempt);
          setConnectionError("");
        }
      } catch (err) {
        if (!cancelled)
          setConnectionError(
            err instanceof Error
              ? err.message
              : "Timer connection lost. Reconnecting…",
          );
      } finally {
        if (!cancelled) timeout = setTimeout(poll, 1000);
      }
    }
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [attempt.id, attempt.isPreview]);

  async function startTimer() {
    const data = await playSpeakingTimer(attempt.id);
    setLive((current) => ({
      ...current,
      speakingTimer: data.speakingTimer,
      serverTime: data.serverTime,
    }));
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.stage}
      aria-label="Speaking picture comparison"
      onCancel={(event) => {
        event.preventDefault();
        onReturn();
      }}
    >
      <div className={styles.toolbar}>
        <SpeakingTimer
          timer={live.speakingTimer ?? { startedAt: null, deadlineAt: null }}
          serverTime={live.serverTime}
          canStart={canStartTimer && live.status === "in-progress"}
          onStart={startTimer}
        />
        <button
          className={styles.returnButton}
          type="button"
          onClick={onReturn}
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Return
        </button>
      </div>
      {connectionError && (
        <p className={styles.connectionError} role="status">
          {connectionError}
        </p>
      )}
      <div className={styles.pictureArea}>
        {picture ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className={styles.picture}
              src={picture.url}
              alt={`${live.questions[0]?.prompt ?? ""} ${picture.label}`}
            />
          </>
        ) : (
          <p role="alert">
            The picture pair could not be loaded. Return and open Speaking
            again.
          </p>
        )}
      </div>
    </dialog>
  );
}
