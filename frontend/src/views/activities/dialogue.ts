/** One Web Audio clock drives both the spoken lines and the mouth animation. */
export class Dialogue {
  private context?: AudioContext;
  private analyser?: AnalyserNode;
  private wave = new Float32Array(512);
  private active?: AudioBufferSourceNode;
  private epoch = 0;
  private cache = new Map<string, AudioBuffer>();

  unlock() {
    if (!this.context) {
      this.context = new AudioContext();
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = this.wave.length;
      this.analyser.connect(this.context.destination);
    }
    return this.context.resume();
  }

  volume() {
    if (!this.active || !this.analyser) return 0;
    this.analyser.getFloatTimeDomainData(this.wave);
    let sum = 0;
    for (const value of this.wave) sum += value * value;
    return Math.min(1, Math.sqrt(sum / this.wave.length) * 6);
  }

  async play(urls: string[]) {
    this.stop();
    const epoch = this.epoch;
    await this.unlock();
    const context = this.context!;
    for (const url of urls) {
      let clip = this.cache.get(url);
      if (!clip) {
        const response = await fetch(url);
        if (!response.ok) throw new Error("Missing dialogue");
        clip = await context.decodeAudioData(await response.arrayBuffer());
        this.cache.set(url, clip);
      }
      if (epoch !== this.epoch) return false;
      const source = context.createBufferSource();
      this.active = source;
      source.buffer = clip;
      source.connect(this.analyser!);
      await new Promise<void>((resolve) => {
        source.onended = () => {
          source.disconnect();
          resolve();
        };
        source.start();
      });
      if (epoch !== this.epoch) return false;
      this.active = undefined;
    }
    return true;
  }

  stop() {
    this.epoch++;
    this.active?.stop();
    this.active = undefined;
  }
  close() {
    this.stop();
    void this.context?.close();
    this.context = undefined;
    this.cache.clear();
  }
}
