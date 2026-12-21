import { checkMatch, PAIRS_PER_SET, WORDS_PER_WAVE } from "./core.mjs";

export const OVERFLOW_GRACE_MS = 1400;
export const BURST_INTERVAL_MS = 5000;
export const ROUND_DURATION_MS = 120_000;
export const SPAWN_MS = Object.freeze({ "pre-intermediate": 2200, intermediate: 1800, advanced: 1400 });

export function nextReleaseSize(cursor) {
  return cursor < WORDS_PER_WAVE ? 1 : PAIRS_PER_SET - cursor % PAIRS_PER_SET;
}

export function initialGameState() {
  return { phase: "ready", round: null, selected: null, matched: [], matches: [], visible: [],
    cursor: 0, elapsed: 0, nextSpawnAt: 0, arrivals: [], overflowAt: null, recentPop: [], popSerial: 0,
    errors: 0, hints: 0, hintIds: [], wrongId: null, message: "", feedback: "neutral" };
}

export function activeIds(state) {
  return state.visible.filter((id) => !state.matched.includes(id));
}

export function gameReducer(state, action) {
  if (action.type === "reset") return initialGameState();
  if (action.type === "loading") return { ...initialGameState(), phase: "loading" };
  if (action.type === "failed") return { ...initialGameState(), message: action.message, feedback: "error" };
  if (action.type === "loaded") return { ...initialGameState(), phase: "playing", round: action.round,
    visible: [action.round.spawnOrder[0]], cursor: 1, nextSpawnAt: SPAWN_MS[action.round.band] };
  if (action.type === "clear-pop") return { ...state, recentPop: [] };
  if (action.type === "pause" && ["playing", "paused"].includes(state.phase)) {
    return { ...state, phase: state.phase === "paused" ? "playing" : "paused" };
  }
  if (state.phase !== "playing" || !state.round) return state;
  if (action.type === "tick") {
    const elapsed = Math.min(ROUND_DURATION_MS, state.elapsed + Math.max(0, action.delta));
    if (elapsed === ROUND_DURATION_MS) {
      return { ...state, elapsed, phase: "lost", selected: null, hintIds: [], message: "Time’s up." };
    }
    if (elapsed < state.nextSpawnAt || state.cursor === state.round.spawnOrder.length || action.arrivals === undefined) {
      return { ...state, elapsed };
    }
    if (action.arrivals?.length) {
      const releaseSize = nextReleaseSize(state.cursor);
      const arrivals = action.arrivals.slice(0, releaseSize);
      const cursor = state.cursor + arrivals.length;
      const interval = state.cursor < WORDS_PER_WAVE ? SPAWN_MS[state.round.band]
        : arrivals.length === releaseSize ? BURST_INTERVAL_MS : 0;
      return { ...state, elapsed, visible: [...state.visible, ...state.round.spawnOrder.slice(state.cursor, cursor)],
        cursor, arrivals, nextSpawnAt: elapsed + interval, overflowAt: null };
    }
    if (state.overflowAt !== null && elapsed >= state.overflowAt) {
      return { ...state, elapsed, phase: "lost", selected: null, hintIds: [], message: "The balloon entrance is blocked." };
    }
    return { ...state, elapsed, overflowAt: state.overflowAt ?? elapsed + OVERFLOW_GRACE_MS };
  }
  if (action.type === "clear") return { ...state, selected: null, hintIds: [], wrongId: null, message: "", feedback: "neutral" };
  const active = activeIds(state);
  if (action.type === "hint") {
    if (state.hintIds.length) return state;
    const hint = state.round.edges.find(({ a, b }) => active.includes(a) && active.includes(b)
      && (!state.selected || a === state.selected || b === state.selected)
      && checkMatch(state.round, state.matched, a, b) === "correct");
    if (!hint) return { ...state, message: "The matching balloon is still on its way. Watch the arrivals!", feedback: "neutral" };
    return { ...state, hints: state.hints + 1, hintIds: [hint.a, hint.b], wrongId: null,
      message: "These two balloons match. Pop them to make room!", feedback: "neutral" };
  }
  if (action.type !== "select" || !active.includes(action.id)) return state;
  const balloon = state.round.balloons.find((item) => item.id === action.id);
  if (state.selected === balloon.id) return { ...state, selected: null, hintIds: [], wrongId: null, message: "", feedback: "neutral" };
  const first = state.round.balloons.find((item) => item.id === state.selected);
  if (!first || first.group !== balloon.group) return { ...state, selected: balloon.id, wrongId: null, message: "", feedback: "neutral",
    hintIds: state.hintIds.includes(balloon.id) ? state.hintIds : [] };
  const verdict = checkMatch(state.round, state.matched, first.id, balloon.id);
  if (verdict === "correct") {
    const matched = [...state.matched, first.id, balloon.id];
    return { ...state, phase: matched.length === state.round.spawnOrder.length ? "complete" : "playing", selected: null, matched,
      matches: [...state.matches, { a: first.id, b: balloon.id, group: first.group }], hintIds: [], wrongId: null,
      recentPop: [first.id, balloon.id], popSerial: state.popSerial + 1,
      message: `${first.word} and ${balloon.word} — ${first.group === "opposites" ? "opposites" : "related"}. Space cleared!`, feedback: "success" };
  }
  if (verdict === "would-strand") return { ...state, hintIds: [], message: "Those words are related. Try another partner so every balloon can be matched.", feedback: "neutral" };
  if (verdict !== "wrong") return state;
  return { ...state, errors: state.errors + 1, hintIds: [], wrongId: balloon.id,
    message: `Try again. Find ${first.group === "opposites" ? "the opposite of" : "a similar or stronger adjective for"} “${first.word}”.`, feedback: "error" };
}
