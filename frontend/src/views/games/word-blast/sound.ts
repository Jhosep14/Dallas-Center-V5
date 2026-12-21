import type { Cue, Group } from "./game";

export class Sounds {
  private context?: AudioContext;
  private speech?: SpeechSynthesisUtterance;
  muted = false;

  unlock() {
    if (this.muted || !window.AudioContext) return;
    this.context ??= new AudioContext();
    if (this.context.state === "suspended") void this.context.resume();
  }
  toggle() {
    this.muted = !this.muted;
    if (this.muted) this.stopSpeech();
    else {
      this.unlock();
      this.play("swap");
    }
  }
  private stopSpeech() {
    if (this.speech) window.speechSynthesis.cancel();
    this.speech = undefined;
  }
  say(text: string) {
    if (
      this.muted ||
      !window.speechSynthesis ||
      !window.SpeechSynthesisUtterance
    )
      return;
    this.stopSpeech();
    const voice = (this.speech = new SpeechSynthesisUtterance(text));
    voice.lang = "en-US";
    voice.rate = 0.82;
    voice.onend = voice.onerror = () => {
      if (this.speech === voice) this.speech = undefined;
    };
    window.speechSynthesis.speak(voice);
  }
  play(cue: Cue, group?: Group) {
    if (this.muted) return;
    if (cue === "clear" && group) this.say(group.word.english);
    const ctx = this.context;
    if (!ctx) return;
    const tone = (
      start: number,
      end: number,
      len: number,
      delay = 0,
      gain = 0.075,
    ) => {
      const t = ctx.currentTime + delay;
      const note = ctx.createOscillator(),
        volume = ctx.createGain();
      note.type = "sine";
      note.frequency.setValueAtTime(start, t);
      note.frequency.exponentialRampToValueAtTime(end, t + len);
      volume.gain.setValueAtTime(0.0001, t);
      volume.gain.linearRampToValueAtTime(gain, t + 0.008);
      volume.gain.exponentialRampToValueAtTime(0.0001, t + len);
      note.connect(volume).connect(ctx.destination);
      note.start(t);
      note.stop(t + len);
    };
    const chord = (notes: number[], step = 0.09) =>
      notes.forEach((f, i) => tone(f, f, 0.43, i * step, 0.044));
    switch (cue) {
      case "fire":
        tone(155, 870, 0.22);
        tone(198, 50, 0.17);
        break;
      case "bounce":
        tone(277, 78, 0.31);
        tone(196, 76, 0.25, 0.14);
        break;
      case "swap":
        tone(720, 890, 0.13);
        break;
      case "clear":
      case "gem":
        chord([660, 990, 1320], 0.055);
        break;
      case "ice":
      case "hint":
        chord([880, 1175, 1568]);
        break;
      case "burst":
        for (let i = 0; i < 6; i++)
          tone(970 + Math.random() * 750, 360, 0.15, i * 0.023, 0.027);
        break;
      case "rewind":
        tone(220, 1350, 0.54);
        break;
      case "won":
        chord([523, 659, 784, 1047, 1319]);
        break;
      case "lost":
        chord([330, 277, 247, 165]);
        break;
      case "danger":
        tone(395, 370, 0.33);
        tone(395, 370, 0.33, 0.36);
        break;
    }
  }
  close() {
    this.stopSpeech();
    void this.context?.close();
    this.context = undefined;
  }
}
