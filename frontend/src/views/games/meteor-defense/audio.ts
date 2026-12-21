import type { Cue } from "./game";

export class GameAudio {
  private context?: AudioContext;
  private noise?: AudioBuffer;
  private static soundEnabled = true;
  get enabled() {
    return GameAudio.soundEnabled;
  }
  set enabled(value: boolean) {
    GameAudio.soundEnabled = value;
  }

  unlock() {
    if (!this.enabled || !window.AudioContext) return;
    if (!this.context) {
      const ctx = (this.context = new AudioContext());
      this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = 2 * Math.random() - 1;
    }
    if (this.context.state === "suspended") void this.context.resume();
  }

  play(cue: Cue) {
    const ctx = this.context;
    if (!ctx || !this.enabled) return;
    const tone = (
      from: number,
      to: number,
      duration: number,
      gain: number,
      delay = 0,
    ) => {
      const start = ctx.currentTime + delay;
      const osc = ctx.createOscillator(),
        volume = ctx.createGain();
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(to, start + duration);
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.linearRampToValueAtTime(gain, start + 0.009);
      volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      osc.connect(volume).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + duration);
    };
    if (cue === "lock") tone(870, 1360, 0.1, 0.048);
    if (cue === "error") tone(175, 102, 0.16, 0.11);
    if (cue === "warning") {
      tone(590, 550, 0.16, 0.067);
      tone(590, 550, 0.16, 0.067, 0.2);
    }
    if (cue === "wave" || cue === "win") {
      const notes =
        cue === "win" ? [440, 554, 659, 880, 1109] : [554, 740, 880];
      notes.forEach((n, i) => tone(n, n, 0.42, 0.075, i * 0.1));
    }
    if (cue === "fire" || cue === "hit" || cue === "impact") {
      const fire = cue === "fire";
      const start = ctx.currentTime,
        end = start + (fire ? 0.52 : 0.92);
      const src = ctx.createBufferSource(),
        volume = ctx.createGain(),
        filter = ctx.createBiquadFilter();
      src.buffer = this.noise!;
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(fire ? 650 : 4400, start);
      filter.frequency.exponentialRampToValueAtTime(fire ? 3000 : 110, end);
      volume.gain.setValueAtTime(0.0001, start);
      volume.gain.linearRampToValueAtTime(fire ? 0.26 : 0.54, start + 0.025);
      volume.gain.exponentialRampToValueAtTime(0.0001, end);
      src.connect(filter).connect(volume).connect(ctx.destination);
      src.start(start);
      src.stop(end);
      if (fire) tone(260, 780, 0.35, 0.07);
      else tone(cue === "impact" ? 104 : 165, 39, 0.65, 0.23);
    }
  }

  close() {
    void this.context?.close();
    this.context = undefined;
  }
}
