// Projected light and smoke, composited over the 3D scene.
export type Point = { x: number; y: number };
export function glow(
  ctx: CanvasRenderingContext2D,
  p: Point,
  radius: number,
  color: string,
  alpha: number,
) {
  const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
  g.addColorStop(0, color);
  g.addColorStop(1, color + "00");
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
  ctx.globalAlpha = 1;
}

export function embers(
  ctx: CanvasRenderingContext2D,
  p: Point,
  r: number,
  angle: number,
  time: number,
) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = "lighter";
  for (let i = 1; i <= 76; i++) {
    const t = (i * 0.61803 + time * (0.38 + 0.09 * Math.cos(i))) % 1;
    const x = r * (Math.sin(i * 9.3) * (0.7 + t) + Math.cos(i) * 0.49);
    const y = -r * (0.78 + 5.8 * t);
    ctx.globalAlpha = (1 - t) * 0.91;
    ctx.fillStyle = i % 3 ? "#ff7318" : "#ffcc76";
    ctx.fillRect(x, y, Math.max(0.68, r * 0.042), r * (0.05 + (i % 7) * 0.032));
  }
  ctx.restore();
}

export function plume(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  progress: number,
  scale: number,
) {
  const dx = to.x - from.x,
    dy = to.y - from.y;
  const size = scale / 26;
  ctx.save();
  for (let i = 0; i < 52; i++) {
    const f = i / 52;
    const age = progress * (1 - f);
    const x = from.x + dx * f + Math.sin(6.3 * f) * age * 4;
    const y = from.y + dy * f - age * 10;
    const opacity = 0.48 - 0.36 * age;
    glow(
      ctx,
      { x: x + Math.cos(i * 6.8) * age * 7, y },
      (5 + age * 16) * size,
      "#c4d6e7",
      opacity,
    );
  }
  ctx.globalCompositeOperation = "lighter";
  glow(ctx, from, scale * 2, "#ff7413", Math.max(0, 1 - 3 * progress));
  const len = Math.max(1, Math.hypot(dx, dy));
  const p = {
    x: to.x - (dx / len) * scale * 0.6,
    y: to.y - (dy / len) * scale * 0.6,
  };
  glow(ctx, p, scale * 1.6, "#ff7212", 0.84);
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(dy, dx));
  ctx.scale(scale, scale);
  for (let i = 0; i < 2; i++) {
    ctx.fillStyle = i ? "#fff9dd" : "#ff9517";
    ctx.beginPath();
    ctx.moveTo(0, -0.12);
    ctx.lineTo(-1.84 + Math.random() * 0.3, 0);
    ctx.lineTo(0, 0.12);
    ctx.fill();
    ctx.scale(0.65, 0.73);
  }
  ctx.restore();
}

export class Burst {
  age = 0;
  private chunks = Array.from({ length: 74 }, (_, i) => {
    const theta = Math.random() * Math.PI * 2,
      speed = 0.52 + Math.random() * 4.2;
    return {
      vx: Math.cos(theta) * speed,
      vy: Math.sin(theta) * speed,
      size: 0.035 + Math.random() * 0.12,
      color: ["#ff8526", "#fff5af", "#e54b0e", "#ffce65"][i % 4],
    };
  });
  constructor(
    readonly at: Point,
    readonly text: string,
    readonly impact: boolean,
  ) {}

  render(ctx: CanvasRenderingContext2D, r: number) {
    const t = this.age;
    const { x, y } = this.at;
    ctx.save();
    ctx.translate(x, y);
    const f = 1 - Math.exp(-t * 3);
    const flash = Math.max(0, 1 - t * 2.6);
    // A hot, expanding core cools to a few rising puffs behind the fragments.
    for (const [i, c] of this.chunks.entries()) {
      if (i % 3) continue;
      const center = {
        x: c.vx * r * f * 0.61,
        y: r * (c.vy * f * 0.61 - 1.55 * t),
      };
      const size = r * (0.2 + 3 * c.size + 0.64 * f);
      ctx.globalCompositeOperation = "source-over";
      glow(ctx, center, size, "#261e24", Math.max(0, 0.66 - t));
      if (t < 0.46) {
        ctx.globalCompositeOperation = "lighter";
        glow(ctx, center, size * 0.96, "#ff4c04", 0.89 * (1 - t / 0.46));
        glow(ctx, center, size * 0.61, "#ffae2e", flash);
      }
    }
    ctx.globalCompositeOperation = "lighter";
    glow(ctx, { x: 0, y: 0 }, r * (3 + 4 * t), "#ff5711", flash * 0.95);
    glow(ctx, { x: 0, y: 0 }, r * (1.3 + 2 * t), "#ffed9d", flash);
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = "#ffc369";
    ctx.globalAlpha = flash * 0.34;
    ctx.beginPath();
    ctx.arc(0, 0, (0.8 + 6 * t) * r, 0, Math.PI * 2);
    ctx.stroke();
    for (const [i, c] of this.chunks.entries()) {
      const dx = r * c.vx * f,
        dy = r * (c.vy * f + 3 * t * t - (this.impact ? t * 3 : 0));
      const rock = i % 5 === 0;
      ctx.globalAlpha = Math.max(0, 1 - t * 1.25);
      ctx.globalCompositeOperation = rock ? "source-over" : "lighter";
      if (rock) {
        ctx.fillStyle = "#44221b";
        ctx.beginPath();
        ctx.moveTo(dx, dy - r * c.size);
        ctx.lineTo(dx + r * c.size, dy);
        ctx.lineTo(dx - r * c.size, dy + r * c.size);
        ctx.fill();
      }
      ctx.strokeStyle = c.color;
      ctx.lineWidth = rock ? 1 : c.size * r * 0.46;
      ctx.beginPath();
      ctx.moveTo(dx, dy);
      ctx.lineTo(
        dx - c.vx * r * (1 - f) * 0.19,
        dy - r * (c.vy * (1 - f) + t) * 0.19,
      );
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = Math.min(1, Math.max(0, (1.12 - t) * 3));
    ctx.fillStyle = this.impact ? "#ffb19c" : "#fff1c1";
    ctx.font = "700 " + Math.max(16, r * 0.74) + "px Barlow, sans-serif";
    ctx.textAlign = "center";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0a101f";
    ctx.lineWidth = 4;
    ctx.strokeText(this.text, 0, -r * (0.64 + t * 1.85));
    ctx.fillText(this.text, 0, -r * (0.64 + t * 1.85));
    ctx.restore();
  }
}
