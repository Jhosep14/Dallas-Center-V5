export const ROUND_DURATION_MS = 60_000;
export const NORMALIZATION_VERSION = "isolated-words-v1";
const fillers = new Set(["um", "uh", "erm", "er", "hmm"]);

export function normalizeWords(text) {
  return (text.normalize("NFKC").toLowerCase().replaceAll("’", "'")
    .match(/\p{Script=Latin}[\p{Script=Latin}\p{M}]*(?:'[\p{Script=Latin}\p{M}]+)*/gu) ?? [])
    .filter((word) => !fillers.has(word));
}

export function uniqueWords(segments) {
  return [...new Set(segments.flatMap((segment) => normalizeWords(segment.text)))];
}

export function createRound(id, topicId, now) {
  return { id, topicId, startedAt: now, deadline: now + ROUND_DURATION_MS, segments: [], words: [], recent: [], interim: "", remainingMs: ROUND_DURATION_MS, phase: "listening", endReason: null };
}

export function commitSegment(round, segmentId, text, now, getWords = normalizeWords) {
  if (round.phase !== "listening" || now >= round.deadline || round.segments.some((item) => item.id === segmentId)) return round;
  const segments = [...round.segments, { id: segmentId, text }];
  const known = new Set(round.words);
  const recent = getWords(text).map((word, index) => {
    const duplicate = known.has(word);
    known.add(word);
    return { id: `${segmentId}:${index}`, word, duplicate, at: now };
  });
  return { ...round, segments, words: [...known], interim: "", recent: [...round.recent.filter((item) => now - item.at < 6000), ...recent].slice(-5) };
}

// SpeechRecognition events contain a cumulative result list. Interim results
// can be revised; a finalized result index must be committed only once.
export function applyRecognitionEvent(round, epoch, event, now, getWords = normalizeWords) {
  if (round.phase !== "listening" || now >= round.deadline) return round;
  let next = round;
  let interim = "";
  for (let index = event.resultIndex; index < event.results.length; index += 1) {
    const result = event.results[index];
    if (result?.isFinal) next = commitSegment(next, `${epoch}:${index}`, result[0]?.transcript ?? "", now, getWords);
  }
  for (let index = 0; index < event.results.length; index += 1) {
    const result = event.results[index];
    if (result && !result.isFinal) interim += `${result[0]?.transcript ?? ""} `;
  }
  return { ...next, interim: interim.trim() };
}

export function finishRound(round, reason, now) {
  if (round.phase === "completed") return round;
  return { ...round, phase: "completed", interim: "", endReason: reason, elapsedMs: Math.min(ROUND_DURATION_MS, Math.max(0, now - round.startedAt)), remainingMs: Math.max(0, round.deadline - now) };
}

export function validateResult(value, topicIds) {
  if (!value || typeof value !== "object") throw new Error("Invalid round result.");
  const { id, topicId, requestId, segments, elapsedMs, endReason, normalizationVersion } = value;
  const validId = (item) => typeof item === "string" && /^[a-zA-Z0-9:-]{1,120}$/.test(item);
  if (!validId(id) || !validId(requestId) || !topicIds.includes(topicId)) throw new Error("Invalid round or topic.");
  if (normalizationVersion !== NORMALIZATION_VERSION) throw new Error("Please reload the game before saving this round.");
  if (!Number.isFinite(elapsedMs) || elapsedMs < 0 || elapsedMs > ROUND_DURATION_MS) throw new Error("Invalid round duration.");
  if (!["timeout", "stopped", "interrupted", "recognition-error"].includes(endReason)) throw new Error("Invalid completion reason.");
  if (!Array.isArray(segments) || segments.length > 1000) throw new Error("Too many transcript segments.");
  const ids = new Set();
  const cleanSegments = segments.map((item) => {
    if (!item || !validId(item.id) || ids.has(item.id) || typeof item.text !== "string" || item.text.length > 500) throw new Error("Invalid transcript segment.");
    ids.add(item.id);
    return { id: item.id, text: item.text };
  });
  const words = uniqueWords(cleanSegments);
  if (words.length > 1000) throw new Error("Too many words in this round.");
  return { id, topicId, requestId, segments: cleanSegments, elapsedMs, endReason, normalizationVersion, words, count: words.length };
}
