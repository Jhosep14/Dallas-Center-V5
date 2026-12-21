const endpoint = "/api/word-association/turbo-preview";
const sampleRate = 16_000;
const frameSize = 160;
const minLevel = 0.0035;
const previewPauseFrames = 14;
const finalPauseFrames = 30;
const maxClipSamples = 4 * sampleRate;
const maxBatchSamples = 5 * sampleRate;
const streams = new Map();

function emitError(stream, error) {
  if (!stream.closed) postMessage({ type: "errorEvent", streamId: stream.id, message: String(error.message || error) });
}

function newStream(id) {
  return {
    id, closed: false, controller: new AbortController(), frame: new Float32Array(frameSize), offset: 0,
    noise: 0.001, preRoll: [], active: [], voiced: 0, quiet: 0, queued: [], job: null, nextLine: 0,
    earlyDecode: null, triedEarlyDecode: false, earlyInFlight: false,
  };
}

function enqueueClip(stream, useEarlyDecode = false) {
  if (stream.active.length === 0) return;
  const frames = stream.active;
  stream.active = [];
  stream.voiced = 0;
  stream.quiet = 0;
  stream.queued.push({ frames, earlyDecode: useEarlyDecode ? stream.earlyDecode : null });
  stream.earlyDecode = null;
  stream.triedEarlyDecode = false;
  if (stream.job) return;
  stream.job = decodeQueued(stream).catch((error) => {
    stream.queued.length = 0;
    emitError(stream, error);
  }).finally(() => { stream.job = null; });
}

async function transcribe(stream, frames, padding = 0) {
  const audio = new Float32Array((frames.length + padding) * frameSize);
  frames.forEach((frame, index) => audio.set(frame, index * frameSize));
  const response = await fetch(endpoint, {
    method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: audio,
    signal: stream.controller.signal,
  });
  if (!response.ok) throw new Error("Whisper Turbo could not transcribe the audio. Try another round.");
  return (await response.json()).text;
}

async function decodeQueued(stream) {
  while (!stream.closed && stream.queued.length) {
    const { frames, earlyDecode } = stream.queued.shift();
    let size = frames.length * frameSize;
    while (!earlyDecode && stream.queued.length && size + stream.queued[0].frames.length * frameSize <= maxBatchSamples) {
      const { frames: next } = stream.queued.shift();
      frames.push(...next);
      size += next.length * frameSize;
    }
    const earlyText = await earlyDecode;
    const text = earlyText ?? await transcribe(stream, frames);
    if (!stream.closed && typeof text === "string" && /\p{L}/u.test(text)) {
      postMessage({
        type: "event", streamId: stream.id, name: "onLineCompleted",
        line: { id: String(stream.nextLine++), text },
      });
    }
  }
}

function addFrame(stream, frame) {
  const level = Math.sqrt(frame.reduce((sum, sample) => sum + sample * sample, 0) / frame.length);
  const loud = level >= Math.max(minLevel, stream.noise * 3);
  if (stream.active.length) {
    stream.active.push(frame);
    stream.quiet = loud ? 0 : stream.quiet + 1;
    const silent = frame.every((sample) => sample === 0);
    if (!silent) stream.earlyDecode = null;
    if (stream.quiet >= finalPauseFrames) {
      enqueueClip(stream, true);
    } else if (stream.active.length * frameSize >= maxClipSamples) {
      enqueueClip(stream);
    } else if (stream.quiet >= previewPauseFrames && silent && !stream.job && !stream.earlyInFlight && !stream.triedEarlyDecode) {
      // Only reuse the early result if zero padding matches the rest of the pause.
      stream.triedEarlyDecode = true;
      stream.earlyInFlight = true;
      stream.earlyDecode = transcribe(stream, stream.active, finalPauseFrames - stream.quiet)
        .catch(() => null)
        .finally(() => { stream.earlyInFlight = false; });
    }
    return;
  }
  stream.preRoll.push(frame);
  if (stream.preRoll.length > 15) stream.preRoll.shift();
  stream.voiced = loud ? stream.voiced + 1 : 0;
  if (!loud) stream.noise = stream.noise * 0.97 + level * 0.03;
  if (stream.voiced >= 3) {
    stream.active = stream.preRoll;
    stream.preRoll = [];
  }
}

function addAudio(stream, pcm) {
  for (let index = 0; index < pcm.length;) {
    const length = Math.min(pcm.length - index, frameSize - stream.offset);
    stream.frame.set(pcm.subarray(index, index + length), stream.offset);
    stream.offset += length;
    index += length;
    if (stream.offset === frameSize) {
      addFrame(stream, stream.frame);
      stream.frame = new Float32Array(frameSize);
      stream.offset = 0;
    }
  }
}

async function receive({ id, type, streamId, audioBuffer, sampleRate: rate }) {
  const stream = streams.get(streamId);
  try {
    switch (type) {
      case "loadTranscriber": {
        const response = await fetch(endpoint, { cache: "no-store" });
        if (!response.ok) throw new Error("The local Whisper Turbo preview is unavailable.");
        break;
      }
      case "createStream":
        streams.set(streamId, newStream(streamId));
        break;
      case "addAudio":
        if (stream && rate === sampleRate) addAudio(stream, new Float32Array(audioBuffer));
        return;
      case "stop":
        if (stream) {
          if (stream.offset) addFrame(stream, stream.frame);
          enqueueClip(stream);
          await stream.job;
        }
        break;
      case "closeStream":
        if (stream) {
          stream.closed = true;
          stream.controller.abort();
          streams.delete(streamId);
        }
        break;
      case "start":
        break;
      default:
        throw new Error("Unknown local speech request.");
    }
    postMessage({ type: "ok", id });
  } catch (error) {
    if (id !== undefined) postMessage({ type: "error", id, message: String(error.message || error) });
    else if (stream) emitError(stream, error);
  }
}

self.onmessage = ({ data }) => { void receive(data); };
