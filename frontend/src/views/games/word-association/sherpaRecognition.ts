type SpeechResult = {
  isFinal: boolean;
  [index: number]: { transcript: string };
};
type SpeechEvent = {
  resultIndex: number;
  results: { length: number; [index: number]: SpeechResult };
};
type SpeechError = { error: string; message?: string };

/** Web-Speech-shaped adapter around a local Sherpa worker. */
export class SherpaRecognition {
  lang = "en-US";
  continuous = true;
  interimResults = true;
  onstart: (() => void) | null = null;
  onresult: ((event: SpeechEvent) => void) | null = null;
  onerror: ((event: SpeechError) => void) | null = null;
  onend: (() => void) | null = null;

  private worker: Worker | null = null;
  private audioContext: AudioContext | null = null;
  private microphone: MediaStream | null = null;
  private worklet: AudioWorkletNode | null = null;
  private stopped = false;
  private finishing = false;
  private deadline = 0;
  private finals: SpeechResult[] = [];
  private finishResolve: ((event: SpeechEvent | null) => void) | null = null;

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
      // Start both operations while the user's button press still grants browser
      // activation. Waiting for the model first can leave AudioContext suspended.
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
      const worker = new Worker("/assets/sherpa/recognizer-worker.js", {
        type: "module",
      });
      this.worker = worker;
      const loadModel = new Promise<void>((resolve, reject) => {
        worker.onerror = () =>
          reject(new Error("The local speech model could not start."));
        worker.onmessage = (
          event: MessageEvent<{
            type: string;
            message?: string;
            text?: string;
          }>,
        ) => {
          if (event.data.type === "ready") resolve();
          if (event.data.type === "error")
            reject(
              new Error(
                event.data.message || "The local speech model could not start.",
              ),
            );
        };
        worker.postMessage({ type: "initialize" });
      });
      const [, microphone] = await Promise.all([
        loadModel,
        getMicrophone,
        resumeAudio,
      ]);
      if (this.stopped) return;
      worker.onerror = () =>
        this.fail("The local speech recognition worker stopped unexpectedly.");
      await context.audioWorklet.addModule("/assets/sherpa/audio-worklet.js");
      if (this.stopped) return;
      const source = context.createMediaStreamSource(microphone);
      const worklet = new AudioWorkletNode(context, "speech-audio-processor");
      this.worklet = worklet;
      const silence = context.createGain();
      silence.gain.value = 0;
      source.connect(worklet);
      worklet.connect(silence);
      silence.connect(context.destination);
      worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
        if (
          !this.stopped &&
          !this.finishing &&
          this.deadline > 0 &&
          performance.now() < this.deadline
        )
          worker.postMessage(
            {
              type: "audio",
              samples: event.data,
              sampleRate: context.sampleRate,
            },
            [event.data.buffer],
          );
      };
      worker.onmessage = (
        event: MessageEvent<{ type: string; message?: string; text?: string }>,
      ) => {
        if (this.stopped) return;
        if (event.data.type === "error") {
          this.fail(
            event.data.message ||
              "Local speech recognition stopped unexpectedly.",
          );
          return;
        }
        if (event.data.type === "finished") {
          this.finishResolve?.({ resultIndex: 0, results: [...this.finals] });
          this.finishResolve = null;
          return;
        }
        if (event.data.type === "partial" || event.data.type === "final") {
          const text = event.data.text || "";
          const result: SpeechResult = {
            isFinal: event.data.type === "final",
            0: { transcript: text },
          };
          const index = this.finals.length;
          const results = [...this.finals, result];
          if (result.isFinal) this.finals.push(result);
          this.onresult?.({ resultIndex: index, results });
        }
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

  private fail(message: string) {
    if (this.stopped) return;
    this.onerror?.({ error: "local-recognition", message });
    this.abort();
  }

  setDeadline(deadline: number) {
    this.deadline = deadline;
  }

  finish(): Promise<SpeechEvent | null> {
    if (this.stopped || !this.worker) return Promise.resolve(null);
    this.finishing = true;
    this.releaseMicrophone();
    return new Promise((resolve) => {
      this.finishResolve = resolve;
      this.worker?.postMessage({ type: "finish" });
    });
  }

  private releaseMicrophone() {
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
    this.finishResolve?.(null);
    this.finishResolve = null;
    this.worker?.terminate();
    this.worker = null;
  }
}
