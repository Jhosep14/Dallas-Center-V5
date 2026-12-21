export type Mode = "en" | "es";
export type Word = { english: string; spanish: string };
export type Target = {
  id: number;
  lane: number;
  word: Word;
  fall: number;
  warning: boolean;
  shot: number | null;
  points: number;
};
export type Cue =
  "lock" | "hit" | "impact" | "fire" | "warning" | "error" | "wave" | "win";
export type Event = { cue: Cue; target?: Target };
export const flightTime = 0.56;
export const multiplier = (streak: number) =>
  1 + Math.min(4, Math.floor(streak / 3));

// Ephemeral practice only. Time advances only while playing. The renderer
// reads target positions each frame, but React only needs discrete changes.
export class Round {
  phase: "ready" | "playing" | "finished" = "ready";
  wave = 0;
  lives = 3;
  score = 0;
  streak = 0;
  best = 0;
  hits = 0;
  errors = 0;
  completedLetters = 0;
  typed = "";
  seconds = 0;
  waveDelay = 0;
  ending = 0;
  targets: Target[] = [];
  missed: Word[] = [];
  private next = 0;
  private id = 0;
  private reload: number[] = [];
  onChange = () => {};
  onEvent = (_event: Event) => {};

  constructor(
    readonly waves: Word[][],
    readonly lanes: number,
  ) {
    this.populate();
  }

  private populate() {
    this.next = 0;
    this.reload = Array(this.lanes).fill(0);
    const falls =
      this.lanes === 3 ? [0.29, 0.53, 0.15] : [0.34, 0.095, 0.47, 0.235];
    falls.forEach((fall, lane) => this.spawn(lane, fall));
  }

  private spawn(lane: number, fall: number) {
    if (this.next === this.waves[this.wave].length) return;
    const word = this.waves[this.wave][this.next++];
    this.targets.push({
      id: this.id++,
      lane,
      fall,
      word,
      warning: false,
      shot: null,
      points: 0,
    });
  }

  get locked() {
    return this.typed
      ? this.targets.find(
          (t) =>
            t.shot === null &&
            t.word.english.toLowerCase().startsWith(this.typed),
        )
      : undefined;
  }

  get accuracy() {
    // Unfinished targets can't earn credit from just the first keystroke.
    const missedLetters = this.missed.reduce((n, w) => n + w.english.length, 0);
    const total = this.completedLetters + this.errors + missedLetters;
    return total ? Math.round((100 * this.completedLetters) / total) : 0;
  }

  get wpm() {
    return Math.round(
      ((this.completedLetters / 5) * 60) / Math.max(1, this.seconds),
    );
  }

  erase() {
    this.typed = this.typed.slice(0, -1);
    this.onChange();
  }

  type(key: string) {
    if (
      this.phase === "finished" ||
      this.ending ||
      this.waveDelay ||
      !/^[a-z-]$/i.test(key)
    )
      return;
    const next = this.typed + key.toLowerCase();
    const target = this.targets.find(
      (t) => t.shot === null && t.word.english.toLowerCase().startsWith(next),
    );
    if (!this.targets.some((t) => t.shot === null)) return;
    this.phase = "playing";
    if (!target) {
      this.errors++;
      this.streak = 0;
      this.onEvent({ cue: "error" });
    } else {
      this.typed = next;
      if (next.length === 1) this.onEvent({ cue: "lock", target });
      if (next === target.word.english.toLowerCase()) {
        this.typed = "";
        this.streak++;
        this.best = Math.max(this.streak, this.best);
        target.points = 100 * multiplier(this.streak);
        target.shot = 0;
        this.onEvent({ cue: "fire", target });
      }
    }
    this.onChange();
  }

  step(dt: number) {
    if (this.phase !== "playing") return;
    if (this.ending > 0) {
      this.ending = Math.max(0, this.ending - dt);
      if (!this.ending) {
        this.phase = "finished";
        if (this.lives) this.onEvent({ cue: "win" });
        this.onChange();
      }
      return;
    }
    if (this.waveDelay > 0) {
      this.waveDelay = Math.max(0, this.waveDelay - dt);
      if (!this.waveDelay) {
        this.wave++;
        this.populate();
        this.onChange();
      }
      return;
    }
    this.seconds += dt;
    for (let lane = 0; lane < this.lanes; lane++) {
      if (this.reload[lane] > 0) {
        this.reload[lane] = Math.max(0, this.reload[lane] - dt);
        if (!this.reload[lane]) {
          this.spawn(lane, 0);
          this.onChange();
        }
      }
    }
    for (const t of this.targets) {
      if (t.shot !== null) {
        // A correct last keystroke always saves the base, even at the line.
        t.shot += dt;
        if (t.shot < flightTime) continue;
        this.hits++;
        this.completedLetters += t.word.english.length;
        this.score += t.points;
        this.onEvent({ cue: "hit", target: t });
      } else {
        t.fall += dt / (19 - this.wave * 1.9);
        if (!t.warning && t.fall > 0.8) {
          t.warning = true;
          this.onEvent({ cue: "warning", target: t });
          this.onChange();
        }
        if (t.fall < 1) continue;
        if (t === this.locked) this.typed = "";
        this.streak = 0;
        this.lives--;
        this.missed.push(t.word);
        this.onEvent({ cue: "impact", target: t });
      }
      this.targets = this.targets.filter((active) => active !== t);
      if (this.next < this.waves[this.wave].length) this.reload[t.lane] = 0.42;
      this.onChange();
      if (!this.lives) break;
    }
    if (
      !this.lives ||
      (!this.targets.length && this.next === this.waves[this.wave].length)
    ) {
      if (!this.lives || this.wave === this.waves.length - 1) {
        this.ending = 0.95;
      } else {
        this.waveDelay = 1.5;
        this.onEvent({ cue: "wave" });
      }
      this.onChange();
    }
  }
}
