"use client";

import { apiFetch } from "@/graphql/client";

import { useEffect, useState, type RefObject } from "react";

type Connection =
  | "checking"
  | "unavailable"
  | "permission"
  | "declined"
  | "connecting"
  | "connected"
  | "reconnecting";
type Link = { token: string; expiresAt: number; clockOffset: number };

export function useExamTabTracking(
  attemptId: string | undefined,
  csrfToken: RefObject<string>,
) {
  const [state, setState] = useState<{
    attemptId?: string;
    connection: Connection;
  }>({ connection: "checking" });
  const [permission, setPermission] = useState<{
    attemptId?: string;
    allowed: boolean | null;
  }>();

  function chooseSharing(allowed: boolean | null) {
    if (!attemptId) return;
    try {
      if (allowed === null)
        sessionStorage.removeItem(`exam-tab-sharing:${attemptId}`);
      else
        sessionStorage.setItem(
          `exam-tab-sharing:${attemptId}`,
          allowed ? "allow" : "decline",
        );
    } catch {
      /* In-memory choice still works. */
    }
    setPermission({ attemptId, allowed });
  }

  useEffect(() => {
    if (!attemptId) return;
    let choice: string | null = null;
    try {
      choice = sessionStorage.getItem(`exam-tab-sharing:${attemptId}`);
    } catch {
      /* Ask on this page if storage is disabled. */
    }
    const allowed =
      permission?.attemptId === attemptId
        ? permission.allowed === true
        : choice === "allow";
    const declined =
      permission?.attemptId === attemptId
        ? permission.allowed === false
        : choice === "decline";
    const channel = "dallas-exam-monitor-v1";
    const nonce = crypto.randomUUID();
    const controller = new AbortController();
    let link: Link | undefined;
    let pairing = false;
    let disposed = false;
    let lastReply = 0;

    function update(connection: Connection) {
      if (!disposed) setState({ attemptId, connection });
    }
    function post(type: string, fields: Record<string, unknown> = {}) {
      window.postMessage(
        { channel, type, nonce, attemptId, ...fields },
        window.location.origin,
      );
    }

    async function connect() {
      if (pairing || disposed) return;
      if (link) {
        post("start", link);
        return;
      }
      pairing = true;
      update("connecting");
      try {
        const response = await apiFetch(
          `/api/test/attempts/${encodeURIComponent(attemptId!)}/extension`,
          {
            method: "POST",
            credentials: "same-origin",
            signal: controller.signal,
            headers: { "X-CSRF-Token": csrfToken.current },
          },
        );
        if (!response.ok) throw new Error("Could not link the extension.");
        const data = (await response.json()) as {
          token: string;
          expiresAt: number;
          serverTime: number;
        };
        if (!disposed) {
          const now = Date.now();
          link = {
            token: data.token,
            expiresAt: now + data.expiresAt - data.serverTime,
            clockOffset: data.serverTime - now,
          };
          post("start", link);
        }
      } catch {
        update("reconnecting");
      } finally {
        pairing = false;
      }
    }

    function receive(event: MessageEvent) {
      if (
        event.source !== window ||
        event.origin !== window.location.origin ||
        event.data?.channel !== channel ||
        event.data.nonce !== nonce
      )
        return;
      const message = event.data;
      if (message.type === "available") {
        lastReply = Date.now();
        if (allowed) void connect();
        else update(declined ? "declined" : "permission");
      }
      if (message.type === "unavailable") update("unavailable");
      if (message.type === "connection" && message.attemptId === attemptId) {
        lastReply = Date.now();
        if (message.connection === "expired") {
          link = undefined;
          update("reconnecting");
        } else if (
          ["connected", "reconnecting", "unavailable"].includes(
            message.connection,
          )
        )
          update(message.connection);
      }
    }

    function probe() {
      if (lastReply && Date.now() - lastReply > 18000) update("unavailable");
      post("probe");
    }
    window.addEventListener("message", receive);
    probe();
    const initialCheck = setTimeout(() => {
      if (!lastReply) update("unavailable");
    }, 2500);
    const heartbeat = setInterval(probe, 8000);
    return () => {
      disposed = true;
      controller.abort();
      clearTimeout(initialCheck);
      clearInterval(heartbeat);
      window.removeEventListener("message", receive);
      post("stop");
    };
  }, [attemptId, csrfToken, permission]);

  return {
    connection: state.attemptId === attemptId ? state.connection : "checking",
    allowSharing: () => chooseSharing(true),
    stopSharing: () => chooseSharing(false),
    reviewSharing: () => chooseSharing(null),
  };
}
