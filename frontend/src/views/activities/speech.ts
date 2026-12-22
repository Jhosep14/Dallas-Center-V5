import {
  createCohereNano,
  type CohereNanoTranscriber,
} from "@vpalmisano/cohere-nano-web";

class LanguageWorker {
  private worker = new Worker(
    new URL("./language.worker.ts", import.meta.url),
    { type: "module" },
  );
  private cancel?: () => void;
  request(
    message: object,
    timeout: number,
    onprogress?: (percent: number) => void,
  ) {
    return new Promise<string>((resolve, reject) => {
      const done = (error?: string, result = "") => {
        clearTimeout(timer);
        this.cancel = undefined;
        if (error) reject(new Error(error));
        else resolve(result);
      };
      const timer = setTimeout(
        () => done("Timed out waiting for local inference."),
        timeout,
      );
      this.cancel = () => done("Stopped");
      this.worker.onmessage = ({ data }) => {
        if ("progress" in data) onprogress?.(data.progress);
        else done(data.error, data.result);
      };
      this.worker.onerror = (e) => done(e.message || "Worker unavailable");
      this.worker.postMessage(message);
    });
  }
  stop() {
    this.cancel?.();
    this.worker.terminate();
  }
}

export class Speech {
  private nano?: CohereNanoTranscriber;
  private fallback?: LanguageWorker;
  private classifier?: LanguageWorker;
  private ready = false;
  private stopped = false;
  private cached = false;
  private stream?: MediaStream;
  private recorder?: MediaRecorder;
  constructor(private status: (text: string) => void) {}

  async prepare() {
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      throw new Error("Microphone access needs a secure browser.");
    this.status("Allow microphone access");
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
      video: false,
    });
    // No open microphone while models download or while the character is speaking.
    stream.getTracks().forEach((t) => t.stop());
    if (this.stopped) return;
    this.status("Preparing on-device speech…");
    this.cached = await fetch("/assets/vacation/models/ready.json")
      .then((r) => r.ok)
      .catch(() => false);
    if (this.stopped) return;
    if ("gpu" in navigator) {
      this.nano = createCohereNano({
        modelURL: this.cached
          ? new URL(
              "/assets/vacation/models/vpalmisano/cohere-nano-web/",
              location.href,
            ).href
          : undefined,
        onProgress: (e) => {
          if (e.type === "download")
            this.status("Loading speech · " + e.percent + "%");
        },
      });
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          this.nano.load(),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error("GPU timeout")), 120000);
          }),
        ]);
        if (!this.stopped) void this.loadIntent();
        return;
      } catch (error) {
        this.nano.dispose();
        this.nano = undefined;
        if (this.stopped) return;
        console.warn("Using CPU speech recognition", error);
      } finally {
        clearTimeout(timer);
      }
    }
    this.status("Preparing local speech…");
    this.fallback = new LanguageWorker();
    await this.fallback.request(
      { type: "load", task: "speech", cached: this.cached },
      120000,
      (p) => this.status("Loading local speech · " + p + "%"),
    );
  }
  private async loadIntent() {
    try {
      this.classifier = new LanguageWorker();
      await this.classifier.request(
        { type: "load", task: "language", cached: this.cached },
        120000,
      );
      this.ready = true;
    } catch (e) {
      if (!this.stopped) console.warn("Continuing with the local rubric", e);
      this.classifier?.stop();
    }
  }
  async intent(text: string) {
    if (!this.ready || !this.classifier) return;
    try {
      return await this.classifier.request({ type: "intent", text }, 3500);
    } catch {
      this.ready = false;
      this.classifier.stop();
    }
  }
  async capture(isCurrent: () => boolean) {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
      },
      video: false,
    });
    if (this.stopped || !isCurrent()) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }
    this.stream = stream;
    const r = new MediaRecorder(stream);
    this.recorder = r;
    const chunks: Blob[] = [];
    const clip = new Promise<Blob>((resolve, reject) => {
      r.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      r.onstop = () => resolve(new Blob(chunks, { type: r.mimeType }));
      r.onerror = () => reject(new Error("Recording stopped"));
    });
    r.start();
    return { clip };
  }
  release() {
    if (this.recorder?.state === "recording") this.recorder.stop();
    this.recorder = undefined;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = undefined;
  }
  async transcript(clip: Blob) {
    if (!clip.size) return "";
    const context = new OfflineAudioContext(1, 1, 16000);
    const buffer = await context.decodeAudioData(await clip.arrayBuffer());
    const samples = buffer.getChannelData(0);
    if (buffer.duration < 0.2 || !samples.some((x) => Math.abs(x) > 0.012))
      return "";
    if (this.nano) {
      const out = await this.nano.transcribe(clip, {
        language: "en",
        mode: "verbatim",
      });
      return out.text.trim();
    }
    if (!this.fallback) throw new Error("Speech engine unavailable");
    return (
      await this.fallback.request({ type: "listen", samples }, 30000)
    ).trim();
  }
  stop() {
    this.stopped = true;
    this.release();
    this.nano?.dispose();
    this.fallback?.stop();
    this.classifier?.stop();
  }
}
