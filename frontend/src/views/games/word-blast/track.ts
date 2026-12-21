import { CatmullRomCurve3, Vector3 } from "three";
import type { Game, Group, Position } from "./game";

export class Track {
  curve: CatmullRomCurve3;
  length: number;
  idol: number;
  center: Position;
  muzzle: Position;
  next: Position;
  constructor(
    readonly width: number,
    readonly height: number,
  ) {
    const portrait = width < height * 0.94;
    const top = portrait
      ? Math.max(height * 0.194, width > 600 && height > 700 ? 164 : 119)
      : Math.max(height * 0.18, height > 540 ? 105 : 66);
    const bottom = portrait
      ? height - Math.max(height * 0.245, width > 600 ? 192 : 157)
      : height - Math.max(height * 0.184, height > 540 ? 115 : 84);
    const cx = width / 2,
      cy = (top + bottom) / 2;
    // Bound the aspect ratio to leave space for the brass edges between
    // neighboring coils, even on ultrawides and phones in landscape.
    const ry = Math.min((bottom - top) / 2, width * 0.61);
    const rx = Math.min(width * (portrait ? 0.42 : 0.404), ry * 2.3);
    const dx = rx * (portrait ? 0.276 : 0.298);
    const dy = ry * 0.267;
    // Wind clockwise from the left gate. Offset the origin by a quarter
    // of the pitch to center the opposing sides of each turn on the idol.
    const start = 0.392,
      end = 3;
    const points = Array.from({ length: 181 }, (_, i) => {
      const turns = start + ((end - start) * i) / 180;
      const angle = Math.PI * 2 * turns;
      const x = rx - (turns - 0.75) * dx,
        y = ry - (turns - 1) * dy;
      return new Vector3(
        cx + dx * 0.25 + x * Math.cos(angle),
        cy + dy * 0.25 + y * Math.sin(angle),
        0,
      );
    });
    this.curve = new CatmullRomCurve3(points);
    this.curve.arcLengthDivisions = 2400;
    this.length = this.curve.getLength();
    this.idol = Math.min(rx * (portrait ? 0.585 : 0.5), ry * 0.735);
    this.center = { x: cx, y: cy + dy * 0.41 };
    this.muzzle = { x: cx, y: this.center.y + this.idol * 0.202 };
    this.next = {
      x: cx + this.idol * 0.49,
      y: this.center.y + this.idol * 0.31,
    };
  }
  at(t: number): Position {
    return this.curve.getPointAt(Math.max(0, Math.min(1, t)));
  }

  // Order the whole word by its dominant screen axis. Reflect the distance
  // of each logical letter (including spaces and holes) when the rail runs
  // left or up. A shot always refers to the same spelling index.
  layout(game: Game, group: Group) {
    const start = game.distance(group.beads[0]);
    const end = game.distance(group.beads.at(-1)!);
    const a = this.at(start / game.cells);
    const b = this.at(end / game.cells);
    const dx = b.x - a.x,
      dy = b.y - a.y;
    const reversed = Math.abs(dx) >= Math.abs(dy) ? dx < 0 : dy < 0;
    return group.beads.map((bead) => {
      const distance = game.distance(bead);
      const slot = reversed ? start + end - distance : distance;
      return { bead, position: this.at(slot / game.cells), slot };
    });
  }
}
export const separation = (p: Position, q: Position) =>
  Math.hypot(p.x - q.x, p.y - q.y);
export function pointBetween(p: Position, q: Position, t: number): Position {
  return { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
}
