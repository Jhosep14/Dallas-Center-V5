import type { Group, Round } from "./core.mjs";
export const OVERFLOW_GRACE_MS: number;
export const BURST_INTERVAL_MS: number;
export const ROUND_DURATION_MS: number;
export const SPAWN_MS: Readonly<Record<Round["band"], number>>;
export type Arrival = { x: number; y: number };
export function nextReleaseSize(cursor: number): number;
export type GameState = {
  phase: "ready" | "loading" | "playing" | "paused" | "complete" | "lost";
  round: Round | null; selected: string | null; matched: string[];
  matches: { a: string; b: string; group: Group }[]; visible: string[];
  cursor: number; elapsed: number; nextSpawnAt: number; arrivals: Arrival[]; overflowAt: number | null;
  recentPop: string[]; popSerial: number;
  errors: number; hints: number; hintIds: string[]; wrongId: string | null;
  message: string; feedback: "neutral" | "success" | "error";
};
export type GameAction = { type: "reset" | "loading" | "clear-pop" | "pause" | "clear" | "hint" }
  | { type: "loaded"; round: Round } | { type: "failed"; message: string }
  | { type: "tick"; delta: number; arrivals: Arrival[] | null | undefined } | { type: "select"; id: string };
export function initialGameState(): GameState;
export function activeIds(state: GameState): string[];
export function gameReducer(state: GameState, action: GameAction): GameState;
