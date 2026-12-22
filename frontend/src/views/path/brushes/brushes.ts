import type { Point2D } from "../physics/cube-floor";
import { createRng, hexToRgb, mixRgb, rgba, valueNoise2D, type RgbColor } from "./rng";

/**
 * Procedural Canvas 2D brush library recreating the dry media, ink, and gouache
 * reference brushes (Wax crayon, Oil pastel, Star gouache, Charcoal stick,
 * Graphite pencil, G-pen, Ink brush, Calligraphy nib, Marker).
 */
export type BrushKind =
  | "wax-crayon"
  | "oil-pastel"
  | "star-gouache"
  | "charcoal-stick"
  | "graphite-pencil"
  | "g-pen"
  | "ink-brush"
  | "calligraphy-nib"
  | "marker";

export interface BrushOptions {
  color: string;
  size: number;
  opacity?: number;
  seed: number;
  /** Optional secondary tint for multi-pigment media like Star gouache or Oil pastel highlights. */
  accentColor?: string;
}

interface SamplePoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
  tx: number;
  ty: number;
  /** Progress along stroke [0..1]. */
  t: number;
}

function samplePolyline(
  points: readonly Point2D[],
  stepPx: number,
): SamplePoint[] {
  if (points.length < 2) return [];
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    const len = Math.hypot(
      points[i + 1].x - points[i].x,
      points[i + 1].y - points[i].y,
    );
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen < 0.01) return [];

  const samples: SamplePoint[] = [];
  let walked = 0;

  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const segLen = segLens[i];
    if (segLen < 0.01) continue;
    const tx = (b.x - a.x) / segLen;
    const ty = (b.y - a.y) / segLen;
    const nx = -ty;
    const ny = tx;
    const steps = Math.max(1, Math.ceil(segLen / stepPx));

    for (let s = 0; s <= steps; s += 1) {
      if (i > 0 && s === 0) continue;
      const u = s / steps;
      const dist = walked + segLen * u;
      samples.push({
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u,
        nx,
        ny,
        tx,
        ty,
        t: dist / totalLen,
      });
    }
    walked += segLen;
  }

  return samples;
}

/** Adds subtle organic hand jitter along a straight line between two corners. */
export function makeHandLine(
  from: Point2D,
  to: Point2D,
  seed: number,
  wobble = 1.4,
): Point2D[] {
  const rng = createRng(seed);
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  const segments = Math.max(3, Math.round(len / 18));
  const nx = -(to.y - from.y) / (len || 1);
  const ny = (to.x - from.x) / (len || 1);
  const pts: Point2D[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const taper = Math.sin(t * Math.PI);
    const offset = (rng() - 0.5) * 2 * wobble * taper;
    pts.push({
      x: from.x + (to.x - from.x) * t + nx * offset,
      y: from.y + (to.y - from.y) * t + ny * offset,
    });
  }
  return pts;
}

/* -------------------------------------------------------------------------- */
/* 1. Wax Crayon — waxy stroke with rich paper-tooth white/canvas speckles    */
/* -------------------------------------------------------------------------- */
export function strokeWaxCrayon(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.92, seed } = options;
  const base = hexToRgb(options.color);
  const light = mixRgb(base, { r: 255, g: 248, b: 235 }, 0.25);
  const rng = createRng(seed);
  const samples = samplePolyline(points, Math.max(1.2, size * 0.14));

  ctx.save();
  for (const p of samples) {
    const half = size * 0.52;
    const edgePressure = 0.72 + 0.28 * Math.sin(p.t * Math.PI);
    const grains = Math.max(10, Math.round(size * 1.45));

    for (let g = 0; g < grains; g += 1) {
      const across = (rng() - 0.5) * 2 * half * edgePressure;
      const along = (rng() - 0.5) * size * 0.35;
      const gx = p.x + p.nx * across + p.tx * along;
      const gy = p.y + p.ny * across + p.ty * along;

      // Paper tooth threshold: skip valleys so authentic speckled crayon texture appears!
      const tooth = valueNoise2D(gx * 0.42, gy * 0.42, seed ^ 0x55aa);
      if (tooth < 0.36) continue;

      const edgeFalloff = 1 - Math.abs(across) / (half + 0.01);
      if (rng() > edgeFalloff * 1.15 + 0.15) continue;

      const grainSize = 0.9 + rng() * (size * 0.17);
      const tone = tooth > 0.76 ? light : base;
      ctx.fillStyle = rgba(tone, opacity * (0.45 + tooth * 0.55));
      ctx.fillRect(gx - grainSize * 0.5, gy - grainSize * 0.5, grainSize, grainSize);
    }
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* 2. Oil Pastel — thick creamy impasto ribbons with parallel bristle ridges  */
/* -------------------------------------------------------------------------- */
export function strokeOilPastel(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.94, seed } = options;
  const base = hexToRgb(options.color);
  const cream = mixRgb(base, { r: 255, g: 246, b: 224 }, 0.28);
  const deep = mixRgb(base, { r: 30, g: 18, b: 10 }, 0.22);
  const rng = createRng(seed);
  const samples = samplePolyline(points, Math.max(1.6, size * 0.18));
  if (samples.length < 2) return;

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Soft creamy under-ribbon
  ctx.beginPath();
  ctx.moveTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i += 1) {
    ctx.lineTo(samples[i].x, samples[i].y);
  }
  ctx.strokeStyle = rgba(base, opacity * 0.58);
  ctx.lineWidth = size * 0.96;
  ctx.stroke();

  // Parallel thick impasto ridges along stroke normal
  const ridges = Math.max(6, Math.round(size * 0.52));
  for (let r = 0; r < ridges; r += 1) {
    const normOffset = (r / (ridges - 1) - 0.5) * size * 0.88;
    const isHighlight = r % 3 === 0;
    const isEdge = r === 0 || r === ridges - 1;
    const tone: RgbColor = isEdge ? deep : isHighlight ? cream : base;
    const ridgeWidth = Math.max(1.3, (size / ridges) * (0.95 + rng() * 0.65));

    ctx.beginPath();
    let started = false;
    for (let i = 0; i < samples.length; i += 1) {
      const p = samples[i];
      const wobble = (valueNoise2D(p.x * 0.14, p.y * 0.14, seed + r * 31) - 0.5) * 1.8;
      const rx = p.x + p.nx * (normOffset + wobble);
      const ry = p.y + p.ny * (normOffset + wobble);
      // Slight natural break at very start/end of pastel drag
      if (isEdge && (p.t < 0.04 || p.t > 0.96) && rng() < 0.35) {
        started = false;
        continue;
      }
      if (!started) {
        ctx.moveTo(rx, ry);
        started = true;
      } else {
        ctx.lineTo(rx, ry);
      }
    }
    ctx.strokeStyle = rgba(tone, opacity * (isEdge ? 0.65 : isHighlight ? 0.52 : 0.72));
    ctx.lineWidth = ridgeWidth;
    ctx.stroke();
  }

  // Subtle buttery pastel specks near the edges
  for (let i = 0; i < samples.length; i += 2) {
    const p = samples[i];
    if (rng() > 0.45) continue;
    const side = rng() > 0.5 ? 1 : -1;
    const dist = size * (0.42 + rng() * 0.14);
    ctx.fillStyle = rgba(base, opacity * 0.55);
    ctx.beginPath();
    ctx.arc(p.x + p.nx * side * dist, p.y + p.ny * side * dist, 0.9 + rng() * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* 3. Star Gouache — melting translucent washes + luminous flecks of light    */
/* -------------------------------------------------------------------------- */
export function strokeStarGouache(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.85, seed } = options;
  const base = hexToRgb(options.color);
  const accent = options.accentColor
    ? hexToRgb(options.accentColor)
    : mixRgb(base, { r: 225, g: 242, b: 255 }, 0.36);
  const deep = mixRgb(base, { r: 26, g: 24, b: 64 }, 0.25);
  const fleckLight = { r: 255, g: 250, b: 224 };
  const rng = createRng(seed);
  const samples = samplePolyline(points, Math.max(2.4, size * 0.24));

  ctx.save();
  // Soft wet pigment clouds melting together
  for (const p of samples) {
    const clouds = 3;
    for (let c = 0; c < clouds; c += 1) {
      const jitterR = size * (0.26 + rng() * 0.42);
      const angle = rng() * Math.PI * 2;
      const offset = rng() * size * 0.34;
      const cx = p.x + Math.cos(angle) * offset;
      const cy = p.y + Math.sin(angle) * offset;
      const n = valueNoise2D(cx * 0.08, cy * 0.08, seed + 17);
      const pigment = n > 0.62 ? accent : n < 0.32 ? deep : base;

      const grad = ctx.createRadialGradient(cx, cy, jitterR * 0.08, cx, cy, jitterR);
      grad.addColorStop(0, rgba(pigment, opacity * 0.34));
      grad.addColorStop(0.68, rgba(pigment, opacity * 0.22));
      grad.addColorStop(1, rgba(pigment, 0));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, jitterR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Signature Star Gouache luminous flecks & tiny light speckles
  for (let i = 0; i < samples.length; i += 2) {
    const p = samples[i];
    if (rng() > 0.48) continue;
    const spread = size * 0.56;
    const fx = p.x + (rng() - 0.5) * 2 * spread;
    const fy = p.y + (rng() - 0.5) * 2 * spread;
    const r = 0.55 + rng() * 1.15;
    ctx.fillStyle = rgba(fleckLight, 0.55 + rng() * 0.4);
    ctx.beginPath();
    ctx.arc(fx, fy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* 4. Charcoal Stick — crumbly dark stroke with dusty irregular scatter       */
/* -------------------------------------------------------------------------- */
export function strokeCharcoalStick(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.9, seed } = options;
  const base = hexToRgb(options.color);
  const rng = createRng(seed);
  const samples = samplePolyline(points, Math.max(0.9, size * 0.22));

  ctx.save();
  for (const p of samples) {
    const swell =
      0.7 +
      0.5 * valueNoise2D(p.x * 0.09, p.y * 0.09, seed + 101) *
        Math.sin(Math.min(1, Math.max(0.08, p.t)) * Math.PI);
    const radius = size * 0.55 * swell;

    // Dense rough charcoal core dabs
    const dabs = Math.max(5, Math.round(size * 1.8));
    for (let d = 0; d < dabs; d += 1) {
      const a = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.72) * radius;
      const dx = p.x + Math.cos(a) * dist;
      const dy = p.y + Math.sin(a) * dist;
      const tooth = valueNoise2D(dx * 0.55, dy * 0.55, seed ^ 0x33cc);
      if (tooth < 0.28) continue;

      const dotR = 0.55 + rng() * Math.max(0.7, size * 0.24);
      ctx.fillStyle = rgba(base, opacity * (0.4 + tooth * 0.55));
      ctx.fillRect(dx - dotR * 0.5, dy - dotR * 0.5, dotR, dotR);
    }

    // Crumbly charcoal dust specks around the outside edge
    if (rng() < 0.55) {
      const dustDist = radius * (1.05 + rng() * 0.9);
      const a = rng() * Math.PI * 2;
      ctx.fillStyle = rgba(base, opacity * (0.2 + rng() * 0.35));
      ctx.beginPath();
      ctx.arc(
        p.x + Math.cos(a) * dustDist,
        p.y + Math.sin(a) * dustDist,
        0.4 + rng() * 0.85,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* 5. Graphite Pencil — fine-grain translucent sketchy pencil line            */
/* -------------------------------------------------------------------------- */
export function strokeGraphitePencil(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.84, seed } = options;
  const base = hexToRgb(options.color);
  const rng = createRng(seed);
  const samples = samplePolyline(points, Math.max(0.75, size * 0.24));

  ctx.save();
  for (const p of samples) {
    const grains = Math.max(4, Math.round(size * 1.7));
    for (let g = 0; g < grains; g += 1) {
      const across = (rng() - 0.5) * size * 1.05;
      const gx = p.x + p.nx * across + (rng() - 0.5) * 0.7;
      const gy = p.y + p.ny * across + (rng() - 0.5) * 0.7;
      const paper = valueNoise2D(gx * 0.65, gy * 0.65, seed ^ 0x9e37);
      if (paper < 0.34) continue;
      const r = 0.45 + rng() * Math.max(0.5, size * 0.22);
      ctx.fillStyle = rgba(base, opacity * (0.28 + paper * 0.58));
      ctx.fillRect(gx, gy, r, r);
    }
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* 6. G-Pen — crisp expressive tapered ink stroke                             */
/* -------------------------------------------------------------------------- */
export function strokeGPen(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.96 } = options;
  const base = hexToRgb(options.color);
  const samples = samplePolyline(points, 1.1);
  if (samples.length < 2) return;

  ctx.save();
  ctx.fillStyle = rgba(base, opacity);
  for (const p of samples) {
    const taper = Math.pow(Math.sin(Math.min(1, Math.max(0.02, p.t)) * Math.PI), 0.58);
    const r = Math.max(0.45, size * 0.52 * (0.3 + 0.7 * taper));
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* 7. Ink Brush — expressive split-bristle dry ink strokes                    */
/* -------------------------------------------------------------------------- */
export function strokeInkBrush(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.94, seed } = options;
  const base = hexToRgb(options.color);
  const rng = createRng(seed);
  const samples = samplePolyline(points, 1.3);
  if (samples.length < 2) return;

  const bristles = Math.max(5, Math.round(size * 1.4));
  ctx.save();
  ctx.lineCap = "round";

  for (let b = 0; b < bristles; b += 1) {
    const spread = (b / (bristles - 1) - 0.5) * size * 0.92;
    const dropPoint = 0.62 + rng() * 0.38;
    const width = Math.max(0.55, (size / bristles) * (0.9 + rng() * 0.6));

    ctx.beginPath();
    let penDown = false;
    for (let i = 0; i < samples.length; i += 1) {
      const p = samples[i];
      // Dry-brush bristle separation toward the tail of the stroke
      if (p.t > dropPoint) {
        penDown = false;
        continue;
      }
      const taper = 0.45 + 0.55 * Math.sin(p.t * Math.PI);
      const bx = p.x + p.nx * spread * taper;
      const by = p.y + p.ny * spread * taper;
      if (!penDown) {
        ctx.moveTo(bx, by);
        penDown = true;
      } else {
        ctx.lineTo(bx, by);
      }
    }
    ctx.strokeStyle = rgba(base, opacity * (0.68 + rng() * 0.28));
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* 8. Calligraphy Nib — ribbon-like angled chisel stroke                      */
/* -------------------------------------------------------------------------- */
export function strokeCalligraphyNib(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.94 } = options;
  const base = hexToRgb(options.color);
  const samples = samplePolyline(points, 1.0);
  if (samples.length < 2) return;

  const nibAngle = -Math.PI / 5;
  const dx = Math.cos(nibAngle) * size * 0.5;
  const dy = Math.sin(nibAngle) * size * 0.5;

  ctx.save();
  ctx.strokeStyle = rgba(base, opacity);
  ctx.lineWidth = 1.6;
  ctx.lineCap = "round";
  for (const p of samples) {
    ctx.beginPath();
    ctx.moveTo(p.x - dx, p.y - dy);
    ctx.lineTo(p.x + dx, p.y + dy);
    ctx.stroke();
  }
  ctx.restore();
}

/* -------------------------------------------------------------------------- */
/* 9. Marker — translucent chisel felt-tip stroke with subtle edge pooling    */
/* -------------------------------------------------------------------------- */
export function strokeMarker(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  const { size, opacity = 0.55 } = options;
  const base = hexToRgb(options.color);
  if (points.length < 2) return;

  ctx.save();
  ctx.lineCap = "square";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.strokeStyle = rgba(base, opacity);
  ctx.lineWidth = size;
  ctx.stroke();
  ctx.restore();
}

export function drawBrushStroke(
  ctx: CanvasRenderingContext2D,
  kind: BrushKind,
  points: readonly Point2D[],
  options: BrushOptions,
) {
  switch (kind) {
    case "wax-crayon":
      return strokeWaxCrayon(ctx, points, options);
    case "oil-pastel":
      return strokeOilPastel(ctx, points, options);
    case "star-gouache":
      return strokeStarGouache(ctx, points, options);
    case "charcoal-stick":
      return strokeCharcoalStick(ctx, points, options);
    case "graphite-pencil":
      return strokeGraphitePencil(ctx, points, options);
    case "g-pen":
      return strokeGPen(ctx, points, options);
    case "ink-brush":
      return strokeInkBrush(ctx, points, options);
    case "calligraphy-nib":
      return strokeCalligraphyNib(ctx, points, options);
    case "marker":
      return strokeMarker(ctx, points, options);
  }
}
