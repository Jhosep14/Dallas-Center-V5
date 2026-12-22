"use client";

import { apiFetch } from "@/graphql/client";

import { useEffect, useState } from "react";
import type { PracticeGame } from "../data/games-data";
import type { VocabularyGameCode } from "./vocabulary/vocabulary.types";

const GUEST_TOKEN_KEY = "dallas-games:guest-device:v1";
export function guestToken() {
  let token = window.localStorage.getItem(GUEST_TOKEN_KEY);
  if (!token) {
    token = `${crypto.randomUUID()}${crypto.randomUUID()}`;
    window.localStorage.setItem(GUEST_TOKEN_KEY, token);
  }
  return token;
}

export async function requestGameStart(
  gameId: string,
  requestId: string,
  signal?: AbortSignal,
) {
  const response = await apiFetch("/api/usage/start", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({ gameId, requestId, deviceToken: guestToken() }),
  });
  return (await response.json()) as {
    allowed?: boolean;
    error?: string;
    onboardingRequired?: boolean;
  };
}

export function useGameSession(
  gameId: VocabularyGameCode | PracticeGame["id"],
  enabled = true,
) {
  const [requestId] = useState(() =>
    typeof crypto !== "undefined" ? crypto.randomUUID() : "",
  );
  const [state, setState] = useState<{
    loading: boolean;
    allowed: boolean;
    error: string | null;
    onboardingRequired: boolean;
  }>({
    loading: enabled,
    allowed: !enabled,
    error: null,
    onboardingRequired: false,
  });

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    void requestGameStart(gameId, requestId, controller.signal)
      .then((payload) => {
        setState({
          loading: false,
          allowed: Boolean(payload.allowed),
          error: payload.error ?? null,
          onboardingRequired: Boolean(payload.onboardingRequired),
        });
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
        setState({
          loading: false,
          allowed: false,
          error:
            "The game session could not be started. Check your connection and try again.",
          onboardingRequired: false,
        });
      });
    return () => controller.abort();
  }, [enabled, gameId, requestId]);

  return state;
}
