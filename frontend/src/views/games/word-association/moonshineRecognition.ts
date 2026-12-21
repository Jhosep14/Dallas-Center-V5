type SpeechResult = {
  isFinal: boolean;
  [index: number]: { transcript: string };
};
type SpeechEvent = {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechResult };
};
type WorkerMessage = {
  type: string;
  id?: number;
  streamId?: string;
  name?: string;
  message?: string;
  line?: { id: string; text: string };
  loaded?: number;
  total?: number;
};
type AudioPacket = {
  samples: Float32Array;
  startFrame: number;
  flushed?: boolean;
};

/** Owns one loaded model for the lifetime of the game page. */
export class MoonshineModel {
  onprogress: ((fraction: number) => void) | null = null;
  onstate: ((state: "loading" | "ready" | "error") => void) | null = null;
  onmessage: ((message: WorkerMessage) => void) | null = null;
  private worker: Worker | null = null;
  private loading: Promise<void> | null = null;
  private nextRequest = 1;
  private pending = new Map<
    number,
    { resolve: () => void; reject: (error: Error) => void }
  >();

  constructor(readonly turboPreview = false) {}

  prepare(): Promise<void> {
    if (this.loading) return this.loading;
    if (
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia ||
      !window.AudioWorkletNode ||
      !window.Worker
    )
      return Promise.reject(
        new Error(
          "Local speech recognition requires a secure page and a modern browser with microphone support.",
        ),
      );
    if (!window.crossOriginIsolated)
      return Promise.reject(
        new Error(
          "Open this game directly in a new browser tab to enable local speech recognition.",
        ),
      );
    try {
      const worker = new Worker(
        this.turboPreview
          ? "/assets/word-association/turbo-preview-worker.js"
          : "/assets/moonshine/stt-worker.js",
        { type: "module" },
      );
      this.worker = worker;
      this.onstate?.("loading");
      worker.onerror = () => {
        this.onmessage?.({
          type: "errorEvent",
          message: "The local speech recognition worker stopped unexpectedly.",
        });
        this.dispose();
        this.onstate?.("error");
      };
      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const message = event.data;
        if (
          (message.type === "ok" || message.type === "error") &&
          message.id !== undefined
        ) {
          const pending = this.pending.get(message.id);
          this.pending.delete(message.id);
          if (message.type === "error")
            pending?.reject(
              new Error(message.message || "Local speech recognition failed."),
            );
          else pending?.resolve();
        } else if (
          message.type === "progress" &&
          message.total &&
          message.loaded !== undefined
        ) {
          this.onprogress?.(Math.min(1, message.loaded / message.total));
        } else this.onmessage?.(message);
      };
      const loading = this.request({
        type: "loadTranscriber",
        transcriberId: "game",
        modelArch: 5,
        optionNames: [],
        optionValues: [],
        source: { kind: "catalog", language: "en" },
        wasmBaseUrl: new URL("/assets/moonshine/", window.location.href).href,
      })
        .then(() => {
          if (this.worker === worker) this.onstate?.("ready");
        })
        .catch((error: unknown) => {
          if (this.worker === worker) {
            this.dispose();
            this.onstate?.("error");
          }
          throw error;
        });
      this.loading = loading;
      return loading;
    } catch (error) {
      this.dispose();
      this.onstate?.("error");
      return Promise.reject(error);
    }
  }

  request(message: Record<string, unknown>): Promise<void> {
    const id = this.nextRequest++;
    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error("Speech recognition was stopped."));
        return;
      }
      this.pending.set(id, { resolve, reject });
      try {
        this.worker.postMessage({ ...message, id });
      } catch (error) {
        this.pending.delete(id);
        reject(error);
      }
    });
  }

  sendAudio(streamId: string, samples: Float32Array, sampleRate: number) {
    this.worker?.postMessage(
      { type: "addAudio", streamId, audioBuffer: samples.buffer, sampleRate },
      [samples.buffer],
    );
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
    this.loading = null;
    for (const request of this.pending.values())
      request.reject(new Error("Speech recognition was stopped."));
    this.pending.clear();
    this.onmessage = null;
  }
}

let nextStream = 0;

/** Web-Speech-shaped adapter for Moonshine's streaming worker. */
export class MoonshineRecognition {
  lang = "en-US";
  continuous = true;
  interimResults = true;
  onstart: (() => void) | null = null;
  onresult: ((event: SpeechEvent) => void) | null = null;
  onerror: ((event: { error: string; message?: string }) => void) | null = null;
  onend: (() => void) | null = null;
  onprogress: ((fraction: number) => void) | null = null;

  private audioContext: AudioContext | null = null;
  private microphone: MediaStream | null = null;
  private worklet: AudioWorkletNode | null = null;
  private stopped = false;
  private finishing = false;
  private firstFrame = 0;
  private lastFrame = 0;
  private audioFlushed: (() => void) | null = null;
  private finals: SpeechResult[] = [];
  private finalIds = new Set<string>();
  private readonly streamId = `round-${++nextStream}`;
  private streamCreated = false;
  constructor(private readonly model: MoonshineModel) {}

  start() {
    void this.initialize();
  }

  private async initialize() {
    try {
      if (
        !window.isSecureContext ||
        !navigator.mediaDevices?.getUserMedia ||
        !window.AudioWorkletNode ||
        !window.Worker
      ) {
        throw new Error(
          "Local speech recognition requires a secure page and a modern browser with microphone support.",
        );
      }
      if (!window.crossOriginIsolated)
        throw new Error(
          "Open this game directly in a new browser tab to enable local speech recognition.",
        );
      // Initiate both in the click handler, before the model download can lose user activation.
      const context = new AudioContext({ sampleRate: 16000 });
      this.audioContext = context;
      const resumeAudio = context.resume();
      const getMicrophone = navigator.mediaDevices
        .getUserMedia({
          audio: {
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
          },
          video: false,
        })
        .then((microphone) => {
          if (this.stopped)
            microphone.getTracks().forEach((track) => track.stop());
          else this.microphone = microphone;
          return microphone;
        });
      this.model.onmessage = (message) => this.handleMessage(message);
      const [, microphone] = await Promise.all([
        this.model.prepare(),
        getMicrophone,
        resumeAudio,
      ]);
      if (this.stopped) return;
      this.streamCreated = true;
      await this.model.request({
        type: "createStream",
        transcriberId: "game",
        streamId: this.streamId,
        updateInterval: 0.5,
      });
      if (this.stopped) return;
      await this.model.request({ type: "start", streamId: this.streamId });
      if (this.stopped) return;
      await context.audioWorklet.addModule(
        "/assets/moonshine/audio-worklet.js?v=3",
      );
      if (this.stopped) return;
      const source = context.createMediaStreamSource(microphone);
      const worklet = new AudioWorkletNode(
        context,
        "speech-audio-processor",
        this.model.turboPreview
          ? { processorOptions: { packetSize: 512 } }
          : undefined,
      );
      this.worklet = worklet;
      const silence = context.createGain();
      silence.gain.value = 0;
      source.connect(worklet);
      worklet.connect(silence);
      silence.connect(context.destination);
      worklet.port.onmessage = ({ data }: MessageEvent<AudioPacket>) => {
        if (this.stopped) return;
        const from = Math.max(0, this.firstFrame - data.startFrame);
        const to = Math.min(
          data.samples.length,
          this.lastFrame - data.startFrame,
        );
        if (to > from) {
          const samples =
            from === 0 && to === data.samples.length
              ? data.samples
              : data.samples.slice(from, to);
          this.model.sendAudio(this.streamId, samples, context.sampleRate);
        }
        if (data.flushed) this.audioFlushed?.();
      };
      microphone.getAudioTracks().forEach((track) =>
        track.addEventListener("ended", () => {
          if (!this.stopped && !this.finishing)
            this.fail("Your microphone disconnected. Check it and try again.");
        }),
      );
      if (!this.stopped) this.onstart?.();
    } catch (error) {
      if (this.stopped) return;
      const message =
        error instanceof Error && error.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow microphone access in your browser and try again."
          : error instanceof Error
            ? error.message
            : "Unable to start local speech recognition.";
      this.fail(message);
    }
  }

  private handleMessage(message: WorkerMessage) {
    if (this.stopped) return;
    if (
      message.streamId &&
      message.streamId !== this.streamId &&
      message.streamId !== "unknown"
    )
      return;
    if (message.type === "errorEvent") {
      this.fail(
        message.message || "Local speech recognition stopped unexpectedly.",
      );
    } else if (
      message.type === "event" &&
      message.line &&
      (message.name === "onLineTextChanged" ||
        message.name === "onLineCompleted")
    ) {
      if (this.finalIds.has(message.line.id)) return;
      const isFinal = message.name === "onLineCompleted";
      const result: SpeechResult = {
        isFinal,
        0: { transcript: message.line.text },
      };
      const index = this.finals.length;
      if (isFinal) {
        this.finalIds.add(message.line.id);
        this.finals.push(result);
      }
      this.onresult?.({
        resultIndex: index,
        results: isFinal ? [...this.finals] : [...this.finals, result],
      });
    }
  }

  private fail(message: string) {
    if (this.stopped) return;
    this.onerror?.({ error: "local-recognition", message });
    this.abort();
  }

  setDeadline(deadline: number) {
    const context = this.audioContext;
    if (!context) return;
    this.firstFrame = Math.round(context.currentTime * context.sampleRate);
    this.lastFrame =
      this.firstFrame +
      Math.round(
        (Math.max(0, deadline - performance.now()) / 1000) * context.sampleRate,
      );
  }

  async finish(): Promise<SpeechEvent | null> {
    if (this.stopped || !this.streamCreated) return null;
    this.finishing = true;
    const worklet = this.worklet;
    const context = this.audioContext;
    if (worklet && context) {
      // Keep queued and partial packets, clipping them to the actual capture window.
      this.lastFrame = Math.min(
        this.lastFrame,
        Math.round(context.currentTime * context.sampleRate),
      );
      await new Promise<void>((resolve) => {
        const timeout = setTimeout(() => this.audioFlushed?.(), 150);
        this.audioFlushed = () => {
          clearTimeout(timeout);
          this.audioFlushed = null;
          resolve();
        };
        try {
          worklet.port.postMessage("flush");
        } catch {
          this.audioFlushed();
        }
      });
    }
    if (this.stopped) return null;
    this.releaseMicrophone();
    await this.model.request({ type: "stop", streamId: this.streamId });
    await this.model.request({ type: "closeStream", streamId: this.streamId });
    this.streamCreated = false;
    return { resultIndex: 0, results: [...this.finals] };
  }

  private releaseMicrophone() {
    this.audioFlushed?.();
    this.worklet?.disconnect();
    this.worklet = null;
    this.microphone?.getTracks().forEach((track) => track.stop());
    this.microphone = null;
    if (this.audioContext)
      void this.audioContext.close().catch(() => undefined);
    this.audioContext = null;
  }

  abort() {
    if (this.stopped) return;
    this.stopped = true;
    this.releaseMicrophone();
    if (this.model.onmessage) this.model.onmessage = null;
    if (this.streamCreated) {
      this.streamCreated = false;
      void this.model
        .request({ type: "closeStream", streamId: this.streamId })
        .catch(() => undefined);
    }
  }
}
