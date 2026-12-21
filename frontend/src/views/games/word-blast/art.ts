import type { Position } from "./game";
import type { Track } from "./track";

type Ctx = CanvasRenderingContext2D;
const tau = Math.PI * 2;
function disc(c: Ctx, r: number, fill: string | CanvasGradient) {
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.fillStyle = fill;
  c.fill();
}

export function glow(
  c: Ctx,
  p: Position,
  r: number,
  color: string,
  strength = 1,
) {
  c.save();
  c.translate(p.x, p.y);
  const fade = c.createRadialGradient(0, 0, 0, 0, 0, r);
  fade.addColorStop(0, color);
  fade.addColorStop(1, color + "00");
  c.globalAlpha *= strength;
  disc(c, r, fade);
  c.restore();
}

function gold(c: Ctx, r: number) {
  const g = c.createLinearGradient(-r * 0.45, -r, r * 0.6, r);
  ["#fff8a9", "#dc962b", "#754115", "#ffda68", "#9f5a1d", "#452308"].forEach(
    (v, i) => g.addColorStop(i / 5, v),
  );
  return g;
}

// Reusable carved ring around the two gates and the guardian.
function bezel(c: Ctx, r: number) {
  const metal = gold(c, r);
  c.shadowColor = "#120800e0";
  c.shadowBlur = r * 0.28;
  c.shadowOffsetY = r * 0.12;
  disc(c, r * 1.045, "#271505");
  c.shadowBlur = c.shadowOffsetY = 0;
  disc(c, r, metal);
  disc(c, r * 0.955, "#271803");
  disc(c, r * 0.915, "#5e3a13");
  c.save();
  for (let i = 0; i < 28; i++) {
    c.fillStyle = i % 2 ? "#c18438" : "#ffd66b";
    c.fillRect(-r * 0.047, -r * 0.94, r * 0.094, r * 0.102);
    c.fillStyle = "#382409";
    c.fillRect(-r * 0.026, -r * 0.92, r * 0.052, r * 0.084);
    c.rotate(tau / 28);
  }
  c.restore();
  disc(c, r * 0.85, "#331d0b");
  disc(c, r * 0.82, metal);
  disc(c, r * 0.77, "#0e160f");
}

export function gate(red: boolean) {
  const surface = document.createElement("canvas");
  surface.width = surface.height = 296;
  const c = surface.getContext("2d")!;
  c.translate(148, 148);
  bezel(c, 100);
  const accent = red ? "#ff4311" : "#58ffae";
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 75);
  g.addColorStop(0, red ? "#420a06" : "#031c10");
  g.addColorStop(0.69, red ? "#7e160b" : "#09483c");
  g.addColorStop(0.95, red ? "#ff4617" : "#0bbd74");
  g.addColorStop(1, "#361501");
  disc(c, 75, g);
  c.shadowColor = accent;
  c.shadowBlur = 16;
  if (red) {
    c.fillStyle = "#ffe4aa";
    c.beginPath();
    c.arc(0, -5, 41, 0, tau);
    c.fill();
    c.fillRect(-25, 17, 50, 27);
    c.shadowBlur = 0;
    c.fillStyle = "#661a05";
    for (const s of [-1, 1]) {
      c.beginPath();
      c.ellipse(s * 16, -2, 13, 10, -0.34 * s, 0, tau);
      c.fill();
      c.fillRect(s * 9 - 2.5, 31, 5, 15);
    }
    c.beginPath();
    c.moveTo(0, 6);
    c.lineTo(-6, 19);
    c.lineTo(6, 19);
    c.fill();
  } else {
    c.strokeStyle = "#e6ffbf";
    c.lineWidth = 12;
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const x of [-2, 30]) {
      c.beginPath();
      c.moveTo(x, -28);
      c.lineTo(x - 27, 0);
      c.lineTo(x, 28);
      c.stroke();
    }
  }
  return surface;
}

export function floor(c: Ctx, track: Track, d: number) {
  const { center, idol, next } = track;
  c.save();
  c.lineWidth = d * 1.3;
  c.strokeStyle = "#271407";
  c.shadowColor = "#0f0502";
  c.shadowBlur = d * 0.4;
  c.shadowOffsetY = d * 0.16;
  c.lineCap = "round";
  c.beginPath();
  for (let i = 0; i <= 360; i++) {
    const p = track.at(i / 360);
    c.lineTo(p.x, p.y);
  }
  c.stroke();
  c.restore();
  c.save();
  c.translate(center.x, center.y);
  bezel(c, idol * 0.563);
  c.restore();
  c.save();
  c.translate(next.x, next.y);
  bezel(c, idol * 0.162);
  c.restore();
}

export function letter(c: Ctx, p: Position, r: number, value: string) {
  c.save();
  c.translate(p.x, p.y);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font =
    "400 " + r * (value === "W" ? 1.15 : 1.29) + "px 'Lilita One',sans-serif";
  c.lineJoin = "round";
  c.lineWidth = Math.max(1.6, r * 0.113);
  c.strokeStyle = "#1c0d139c";
  c.shadowBlur = r * 0.11;
  c.shadowOffsetY = r * 0.068;
  c.shadowColor = "#000c";
  c.strokeText(value, 0, r * 0.065);
  c.fillStyle = "#fffef4";
  c.shadowBlur = c.shadowOffsetY = 0;
  c.fillText(value, 0, r * 0.065);
  c.restore();
}

export function socket(
  c: Ctx,
  p: Position,
  r: number,
  hue: string,
  active: boolean,
  clue: boolean,
  time: number,
) {
  c.save();
  c.translate(p.x, p.y);
  disc(c, r, "#100b0b");
  disc(c, r, hue + "35");
  c.shadowBlur = r * (clue ? 0.85 : 0.35);
  c.shadowColor = clue ? "#ffef9c" : hue;
  c.lineWidth = r * 0.12;
  c.strokeStyle = hue;
  c.beginPath();
  c.arc(0, 0, r * 0.94, 0, tau);
  c.stroke();
  c.lineCap = "round";
  c.lineWidth = Math.max(1.6, r * 0.078);
  c.strokeStyle = clue || active ? "#fff79c" : "#fff9dc";
  c.setLineDash([r * 0.29, r * 0.24]);
  c.lineDashOffset = active ? -time * r : 0;
  c.beginPath();
  c.arc(0, 0, r * 0.77, 0, tau);
  c.stroke();
  c.setLineDash([]);
  if (active || clue) {
    c.lineWidth = r * 0.105;
    c.beginPath();
    c.arc(0, 0, r * (1.1 + 0.09 * Math.cos(time * 7)), 0, tau);
    c.stroke();
    c.beginPath();
    c.moveTo(-r * 0.26, 0);
    c.lineTo(r * 0.26, 0);
    c.moveTo(0, -r * 0.26);
    c.lineTo(0, r * 0.26);
    c.stroke();
  } else {
    c.beginPath();
    c.moveTo(-r * 0.27, r * 0.24);
    c.lineTo(r * 0.27, r * 0.24);
    c.stroke();
  }
  c.restore();
}

export function aiming(
  c: Ctx,
  from: Position,
  to: Position,
  r: number,
  time: number,
) {
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  c.save();
  c.translate(from.x, from.y);
  c.rotate(angle);
  c.shadowColor = "#f4ad0b";
  c.shadowBlur = 6;
  for (let x = r * 1.26 + ((time * 34) % 14); x < distance - r * 0.9; x += 14) {
    c.fillStyle = "#fff4b4";
    c.beginPath();
    c.arc(x, 0, 2.3, 0, tau);
    c.fill();
  }
  c.restore();
}

export class Shards {
  private bits: {
    p: Position;
    dx: number;
    dy: number;
    r: number;
    age: number;
    life: number;
    color: string;
  }[] = [];
  burst(p: Position, hue: string, r: number) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * tau,
        v = r * (1.6 + Math.random() * 5);
      this.bits.push({
        p,
        dx: Math.cos(a) * v,
        dy: Math.sin(a) * v - r * 2,
        r: r * (0.06 + Math.random() * 0.18),
        age: 0,
        life: 0.4 + Math.random() * 0.45,
        color: [hue, "#ffe584", "#fffce8", hue][i % 4],
      });
    }
  }
  draw(c: Ctx, dt: number) {
    this.bits = this.bits.filter((b) => b.age < b.life);
    for (const b of this.bits) {
      b.age += dt;
      const f = b.age / b.life;
      c.save();
      c.globalAlpha = Math.max(0, 1 - f * f);
      c.translate(
        b.p.x + b.dx * b.age,
        b.p.y + b.dy * b.age + 198 * b.age * b.age,
      );
      c.rotate(f * 9);
      c.fillStyle = b.color;
      c.beginPath();
      c.moveTo(0, -b.r * 1.5);
      c.lineTo(-b.r, 0);
      c.lineTo(b.r * 0.2, b.r);
      c.lineTo(b.r, 0);
      c.fill();
      c.fillStyle = "#fff9";
      c.fillRect(-b.r * 0.15, -b.r, b.r * 0.23, b.r);
      c.restore();
    }
  }
}
