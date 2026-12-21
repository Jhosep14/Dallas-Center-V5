export type Prompt = { english: string; spanish: string; gaps: number[] };
export type Position = { x: number; y: number };
export type Group = { word: Prompt; color: number; beads: Bead[] };
export type Bead = {
  group: Group;
  letter: string;
  empty: boolean;
  at: number;
  shift: number;
  index: number;
};
export type Power = "ice" | "rewind" | "hint";
export type Cue =
  | Power
  | "fire"
  | "bounce"
  | "gem"
  | "clear"
  | "burst"
  | "swap"
  | "won"
  | "lost"
  | "danger";
export type Shot = {
  bead: Bead | null;
  to: Position;
  time: number;
  correct: boolean;
  letter: string;
};
export const speedMultiplier = 1.5;
const speed = 0.142 * speedMultiplier;
export const flight = 0.32;
export const palette = [
  "#f73b49",
  "#22c65e",
  "#1796ff",
  "#bb49fa",
  "#ff7715",
  "#00cccd",
  "#f9bd13",
];
export const requests = ["ice", "rewind", "hint"] as const;
const separation = 1.4;
const gateClearance = 1.6;
const feedSpeed = 5.4; // Marbles per second while rolling out of the gate.
const openingCenters = [45, 32, 19];
const collapseTime = 0.48;
export const ease = (n: number) => n * n * (3 - 2 * n);

export function pattern(g: Group) {
  const letters = g.word.english.toUpperCase().split("");
  for (const b of g.beads) if (b.empty) letters[b.index] = "_";
  return letters.join("");
}

function makeGroup(word: Prompt, color: number) {
  let offset = 0;
  const group: Group = { word, color, beads: [] };
  for (const [index, letter] of [...word.english.toUpperCase()].entries()) {
    if (letter === " ") {
      offset += 0.46;
      continue;
    }
    group.beads.push({
      group,
      letter,
      index,
      empty: word.gaps.includes(index),
      at: offset++,
      shift: 0,
    });
  }
  return group;
}

// Distances on the track are in marble diameters. The board maps the same
// arc length to new screen coordinates when the device rotates.
export class Game {
  groups: Group[] = [];
  // The spiral keeps the same scale as the full 90-marble board.
  readonly cells = 103.89;
  incoming: Group | null = null;
  private cursor = 0;
  private feedDelay = 0;
  travel = 0;
  score = 0;
  combo = 0;
  best = 0;
  errors = 0;
  completed: Prompt[] = [];
  review = new Set<Prompt>();
  ammo = "";
  next = "";
  shot: Shot | null = null;
  freeze = 0;
  hint = 0;
  power: Record<Power, number> = { ice: 2, rewind: 2, hint: 3 };
  phase: "ready" | "running" | "won" | "lost" = "ready";
  notice = "";
  noticeTime = 0;
  victoryDelay = 0;
  slide = 0;
  private rewindDistance = 0;
  private warned = false;
  onChange = () => {};
  onCue = (_cue: Cue, _group?: Group) => {};
  constructor(readonly deck: Prompt[]) {
    // The three opening words span the bottom, right side and top.
    for (const center of openingCenters) {
      const g = this.drawGroup();
      const start = center - g.beads.at(-1)!.at / 2;
      for (const b of g.beads) b.at += start;
      this.groups.push(g);
    }
    const gaps = this.gaps;
    this.ammo = gaps[2].letter;
    this.next = gaps[1].letter;
  }

  get beads() {
    return this.groups.flatMap((g) => g.beads);
  }
  get gaps() {
    return this.beads.filter((b) => b.empty);
  }
  get danger() {
    return this.remaining < 2.2;
  }
  get remaining() {
    const end = this.groups[0]?.beads.at(-1);
    return end ? this.cells - 1.12 - this.distance(end) : Infinity;
  }
  get waiting() {
    return !this.groups.length && !this.victoryDelay && !this.finished;
  }
  private get rewindRoom() {
    const tail = this.groups.at(-1)?.beads[0];
    if (!tail) return 0;
    const limit = this.incoming
      ? this.distance(this.incoming.beads.at(-1)!) + separation
      : gateClearance;
    return Math.min(
      this.travel,
      this.distance(tail) - Math.max(limit, gateClearance),
    );
  }
  get canRewind() {
    return this.rewindRoom > 0.05;
  }
  get busy() {
    return !!(
      this.waiting ||
      this.shot ||
      this.slide ||
      this.victoryDelay ||
      this.rewindDistance
    );
  }
  get finished() {
    return this.phase === "won" || this.phase === "lost";
  }

  distance(b: Bead) {
    return b.at + this.travel + b.shift * ease(this.slide / collapseTime);
  }

  private drawGroup() {
    const i = this.cursor++;
    const last = this.groups.at(-1);
    const color = i % palette.length;
    return makeGroup(
      this.deck[i],
      color === last?.color ? (color + 1) % palette.length : color,
    );
  }

  // Only admitted words can supply either letter. Preserve a queued shot
  // through an arrival, including when another copy of that letter appears.
  private reload(preferred = this.next) {
    const pool = this.gaps.map((b) => b.letter);
    const index = pool.indexOf(preferred);
    this.ammo = pool.splice(index < 0 ? 0 : index, 1)[0] ?? "";
    this.next = pool.find((letter) => letter !== this.ammo) ?? pool[0] ?? "";
  }

  private feed(dt: number) {
    if (!this.incoming) {
      if (this.cursor >= this.deck.length) return;
      this.feedDelay = Math.max(0, this.feedDelay - dt);
      if (this.feedDelay && this.groups.length >= 3) return;
      const g = (this.incoming = this.drawGroup());
      const start = g.beads.at(-1)!.at + this.travel;
      for (const b of g.beads) b.at -= start;
    }
    const g = this.incoming;
    const first = g.beads[0],
      last = g.beads.at(-1)!;
    // An arriving train rolls into the empty space behind the last word.
    // At contact it can only move the marbles it physically reaches.
    const tail = this.groups.at(-1)?.beads[0];
    const pace = this.groups.length < 2 ? feedSpeed * 1.5 : feedSpeed;
    let amount = Math.min(dt * pace, gateClearance - this.distance(first));
    // Keep rolling during a shot, without displacing its target. Reserve
    // both the current and final tail positions during a collapse.
    if ((this.shot || this.slide) && tail) {
      const nearest = Math.min(this.distance(tail), tail.at + this.travel);
      amount = Math.min(amount, nearest - separation - this.distance(last));
    }
    for (const b of g.beads) b.at += Math.max(0, amount);
    if (!this.shot && !this.slide) {
      let ahead = last.at + separation;
      for (let i = this.groups.length - 1; i >= 0; i--) {
        const group = this.groups[i];
        const push = ahead - group.beads[0].at;
        if (push <= 0) break;
        for (const b of group.beads) b.at += push;
        ahead = group.beads.at(-1)!.at + separation;
      }
    }
    if (this.distance(first) >= gateClearance - 1e-6) {
      if (this.groups.at(-1)?.color === g.color)
        g.color = (g.color + 1) % palette.length;
      this.groups.push(g);
      this.incoming = null;
      this.feedDelay = 2.5;
      if (!this.next) this.reload(this.ammo);
      this.onChange();
    }
  }

  swap() {
    if (this.finished || this.busy || !this.next) return;
    [this.ammo, this.next] = [this.next, this.ammo];
    this.hint = 0;
    this.onCue("swap");
    this.onChange();
  }

  use(power: Power) {
    if (this.finished || this.busy || !this.power[power]) return;
    if (power === "rewind") {
      if (!this.canRewind) return;
      this.rewindDistance = Math.min(4, this.rewindRoom);
    }
    if (power === "ice") {
      if (this.freeze > 0) return;
      this.freeze = 7;
    }
    if (power === "hint") {
      if (this.hint > 0) return;
      this.hint = 5;
    }
    this.power[power]--;
    this.onCue(power);
    this.onChange();
  }

  fire(bead: Bead | null, to: Position) {
    if (
      this.finished ||
      this.busy ||
      !this.ammo ||
      (bead && !this.groups.includes(bead.group))
    )
      return;
    this.phase = "running";
    this.noticeTime = 0;
    this.shot = {
      bead,
      to,
      time: 0,
      correct: !!bead?.empty && bead.letter === this.ammo,
      letter: this.ammo,
    };
    this.onCue("fire");
    this.onChange();
  }

  private resolve(s: Shot) {
    const b = s.bead;
    if (!s.correct || !b) {
      this.combo = 0;
      this.errors++;
      if (b) this.review.add(b.group.word);
      this.notice = "¡Rebote! Inténtalo otra vez";
      this.noticeTime = 0.9;
      this.onCue("bounce", b?.group);
    } else {
      b.empty = false;
      this.hint = 0;
      this.reload();
      if (b.group.beads.some((bead) => bead.empty)) {
        this.onCue("gem", b.group);
      } else {
        const word = b.group.word;
        this.combo++;
        this.best = Math.max(this.best, this.combo);
        const award = 100 * Math.min(5, this.combo);
        this.score += award;
        this.completed.push(word);
        this.notice = word.english + " · " + word.spanish + "  +" + award;
        this.noticeTime = 1.36;
        this.onCue("clear", b.group);
      }
    }
    this.onChange();
  }

  private remove(group: Group) {
    this.onCue("burst", group);
    const index = this.groups.indexOf(group);
    const width = group.beads.at(-1)!.at - group.beads[0].at + separation;
    this.groups = this.groups.filter((g) => g !== group);
    if (this.groups.length) {
      // If two runs of the same color meet, keep the word boundary visible.
      for (let i = 1; i < this.groups.length; i++) {
        if (this.groups[i].color === this.groups[i - 1].color)
          this.groups[i].color = palette.findIndex(
            (_, color) =>
              color !== this.groups[i - 1].color &&
              color !== this.groups[i + 1]?.color,
          );
      }
      // Close the vacated space without pulling a visible word back
      // through the gate or moving it into an arriving train.
      const tail = this.groups.at(-1)!.beads[0];
      const limit = this.incoming
        ? this.distance(this.incoming.beads.at(-1)!) + separation
        : gateClearance;
      const back = Math.min(
        width * 0.28,
        Math.max(0, this.distance(tail) - limit),
      );
      for (const [i, g] of this.groups.entries()) {
        const shift = i < index ? -back : width - back;
        for (const bead of g.beads) {
          bead.at += shift;
          bead.shift = -shift;
        }
      }
      this.slide = collapseTime;
    } else if (!this.incoming && this.cursor === this.deck.length) {
      this.victoryDelay = 1.4;
    }
    this.onChange();
  }

  step(dt: number) {
    if (this.finished) return;
    if (this.noticeTime > 0) {
      this.noticeTime = Math.max(0, this.noticeTime - dt);
      if (!this.noticeTime) this.onChange();
    }
    if (this.victoryDelay) {
      this.victoryDelay = Math.max(0, this.victoryDelay - dt);
      if (!this.victoryDelay) {
        this.phase = "won";
        this.onCue("won");
        this.onChange();
      }
      return;
    }
    if (this.phase === "ready") return;
    const couldRewind = this.canRewind;
    if (!this.rewindDistance && (!this.freeze || !this.groups.length))
      this.feed(dt);
    if (this.slide) {
      this.slide = Math.max(0, this.slide - dt);
      if (!this.slide) this.onChange();
      return;
    }
    if (this.shot) {
      const s = this.shot;
      const before = s.time;
      s.time += dt;
      if (before < flight && s.time >= flight) this.resolve(s);
      const done = s.correct && !s.bead!.group.beads.some((b) => b.empty);
      const settle = done ? 0.54 : s.correct ? 0.17 : 0.4;
      if (!s.correct && s.time >= flight) {
        this.travel +=
          0.92 *
          (ease(Math.min(1, (s.time - flight) / settle)) -
            ease(Math.max(0, (before - flight) / settle)));
      }
      if (s.time >= flight + settle) {
        this.shot = null;
        if (done) this.remove(s.bead!.group);
        if (!s.correct) this.checkEnd();
        this.onChange();
      }
      return;
    }
    if (this.rewindDistance) {
      const amount = Math.min(dt * 6, this.rewindDistance);
      this.travel = Math.max(0, this.travel - amount);
      this.rewindDistance -= amount;
      if (!this.rewindDistance) this.onChange();
      return;
    }

    const previous = Math.ceil(this.freeze);
    const hinting = !!this.hint;
    this.hint = Math.max(0, this.hint - dt);
    if (this.freeze > 0) this.freeze = Math.max(0, this.freeze - dt);
    else this.travel += dt * speed;
    if (
      Math.ceil(this.freeze) !== previous ||
      hinting !== !!this.hint ||
      couldRewind !== this.canRewind
    )
      this.onChange();
    this.checkEnd();
  }

  private checkEnd() {
    if (this.remaining <= 0) {
      this.phase = "lost";
      this.groups.forEach((g) => this.review.add(g.word));
      this.onCue("lost");
      this.onChange();
    } else if (this.warned !== this.danger) {
      this.warned = this.danger;
      if (this.warned) this.onCue("danger");
      this.onChange();
    }
  }
}
