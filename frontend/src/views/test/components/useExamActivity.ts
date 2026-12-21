"use client";

import { apiFetch } from "@/graphql/client";

import { useEffect, useState, type RefObject } from "react";
import type {
  BrowserActivityState,
  ExamActivityState,
} from "@/views/test/types";

type ActivityEvent = {
  id: string;
  state: ExamActivityState;
  occurredAt: number;
};

export function useExamActivity(
  attemptId: string | undefined,
  csrfToken: RefObject<string>,
  serverTime: number | undefined,
  onRemoved?: (attemptId: string) => void,
  warningReporterRef?: RefObject<(() => void) | null>,
) {
  const [connection, setConnection] = useState<
    "connecting" | "connected" | "reconnecting"
  >("connecting");

  useEffect(() => {
    if (!attemptId) return;
    const storageKey = `exam-activity:${attemptId}`;
    const offset = (serverTime ?? Date.now()) - Date.now();
    let pending: ActivityEvent[] = [];
    try {
      pending = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]");
      if (!Array.isArray(pending)) pending = [];
    } catch {
      pending = [];
    }
    let current: ActivityEvent | undefined;
    let sending = false;
    let disposed = false;
    let stopped = false;
    let debounce: ReturnType<typeof setTimeout>;

    function persist() {
      try {
        sessionStorage.setItem(storageKey, JSON.stringify(pending));
      } catch {
        // Activity still transmits when browser storage is unavailable.
      }
    }

    async function flush(force = false) {
      if ((sending && !force) || stopped || !current) return;
      sending = true;
      let success = false;
      const events = pending.slice(0, 50);
      if (!events.some((event) => event.id === current?.id))
        events.push(current);
      try {
        const response = await apiFetch(
          `/api/test/attempts/${encodeURIComponent(attemptId!)}/activity`,
          {
            method: "POST",
            credentials: "same-origin",
            keepalive: true,
            headers: {
              "Content-Type": "application/json",
              "X-CSRF-Token": csrfToken.current,
            },
            body: JSON.stringify({ events }),
          },
        );
        if (response.status === 404) {
          stopped = true;
          try {
            sessionStorage.removeItem(storageKey);
          } catch {
            /* Storage may be unavailable. */
          }
          if (!disposed) onRemoved?.(attemptId!);
          return;
        }
        if (response.status === 409) stopped = true;
        if (!response.ok) throw new Error("Activity update failed");
        success = true;
        const sent = new Set(events.map((event) => event.id));
        pending = pending.filter((event) => !sent.has(event.id));
        persist();
        if (!disposed) setConnection("connected");
      } catch {
        if (!disposed) setConnection("reconnecting");
      } finally {
        sending = false;
        if (success && pending.length && !disposed) void flush();
      }
    }

    function update(forcedState?: BrowserActivityState, force = false) {
      const state =
        forcedState ??
        (document.hidden
          ? "hidden"
          : document.hasFocus()
            ? "focused"
            : "unfocused");
      if (current?.state !== state) {
        current = {
          id: crypto.randomUUID(),
          state,
          occurredAt: Math.max(
            Date.now() + offset,
            (current?.occurredAt ?? 0) + 1,
          ),
        };
        pending.push(current);
        persist();
      }
      void flush(force);
    }

    function schedule() {
      clearTimeout(debounce);
      debounce = setTimeout(() => update(), 200);
    }
    function hide() {
      clearTimeout(debounce);
      update("hidden", true);
    }
    function online() {
      update();
    }

    function reportWarning() {
      if (disposed || stopped) return;
      pending.push({
        id: crypto.randomUUID(),
        state: "warning",
        occurredAt: Date.now() + offset,
      });
      persist();
      void flush();
    }
    if (warningReporterRef) warningReporterRef.current = reportWarning;

    update();
    const heartbeat = setInterval(() => update(), 8000);
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("blur", schedule);
    window.addEventListener("focus", schedule);
    window.addEventListener("pagehide", hide);
    window.addEventListener("online", online);
    return () => {
      disposed = true;
      clearTimeout(debounce);
      clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("blur", schedule);
      window.removeEventListener("focus", schedule);
      window.removeEventListener("pagehide", hide);
      window.removeEventListener("online", online);
      if (warningReporterRef?.current === reportWarning)
        warningReporterRef.current = null;
    };
  }, [attemptId, csrfToken, serverTime, onRemoved, warningReporterRef]);

  return connection;
}
