import { createOnlineRecognizer, initASRModule } from "./index.js";

let recognizer = null;
let stream = null;
let lastPartial = "";

async function fetchFile(name) {
  const response = await fetch(new URL(`model/${name}`, import.meta.url));
  if (!response.ok) throw new Error(`Unable to load the local speech model (${name}).`);
  return new Uint8Array(await response.arrayBuffer());
}

async function initialize() {
  const names = ["encoder.aa", "encoder.ab", "encoder.ac", "encoder.ad", "encoder.ae", "encoder.af", "decoder.onnx", "joiner.onnx", "tokens.txt"];
  let completed = 0;
  const [runtime, files] = await Promise.all([
    initASRModule(),
    Promise.all(names.map(async (name) => {
      const data = await fetchFile(name);
      self.postMessage({ type: "progress", completed: ++completed, total: names.length });
      return data;
    })),
  ]);
  const encoderSize = files.slice(0, 6).reduce((total, part) => total + part.length, 0);
  const encoder = new Uint8Array(encoderSize);
  let offset = 0;
  for (const part of files.slice(0, 6)) { encoder.set(part, offset); offset += part.length; }
  for (const [name, data] of [["encoder.onnx", encoder], ["decoder.onnx", files[6]], ["joiner.onnx", files[7]], ["tokens.txt", files[8]]]) {
    runtime.FS_createDataFile("/", name, data, true, true);
  }
  recognizer = createOnlineRecognizer(runtime, {
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: { tokens: "./tokens.txt", debug: 0, numThreads: 1, modelingUnit: "" },
    enableEndpoint: 1,
    rule1MinTrailingSilence: 2.0,
    rule2MinTrailingSilence: 0.6,
    rule3MinUtteranceLength: 20,
  });
  stream = recognizer.createStream();
  // Give the streaming encoder initial context before the first spoken word.
  stream.acceptWaveform(16000, new Float32Array(24000));
  while (recognizer.isReady(stream)) recognizer.decode(stream);
  self.postMessage({ type: "ready" });
}

function feed(samples, sampleRate) {
  if (!recognizer || !stream) return;
  stream.acceptWaveform(sampleRate, samples);
  while (recognizer.isReady(stream)) recognizer.decode(stream);
  const text = String(recognizer.getResult(stream).text || "").trim();
  if (recognizer.isEndpoint(stream)) {
    if (text) self.postMessage({ type: "final", text });
    recognizer.reset(stream);
    lastPartial = "";
  } else if (text !== lastPartial) {
    lastPartial = text;
    self.postMessage({ type: "partial", text });
  }
}

self.onmessage = (event) => {
  try {
    if (event.data.type === "initialize") {
      void initialize().catch((error) => self.postMessage({ type: "error", message: error instanceof Error ? error.message : "Unable to start the local speech model." }));
    } else if (event.data.type === "audio") {
      feed(event.data.samples, event.data.sampleRate);
    } else if (event.data.type === "finish" && recognizer && stream) {
      // Flush speech already received before the microphone was stopped.
      stream.acceptWaveform(16000, new Float32Array(16000));
      stream.inputFinished();
      while (recognizer.isReady(stream)) recognizer.decode(stream);
      const text = String(recognizer.getResult(stream).text || "").trim();
      if (text) self.postMessage({ type: "final", text });
      self.postMessage({ type: "finished" });
    }
  } catch (error) {
    self.postMessage({ type: "error", message: error instanceof Error ? error.message : "Local speech recognition stopped unexpectedly." });
  }
};
