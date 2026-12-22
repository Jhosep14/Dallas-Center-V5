import type { PathIconKind, PathNode } from "../data/path-nodes";
import {
  CUBE_LOGICAL_SIZE,
  getCubeProjection,
  type Point2D,
} from "../physics/cube-floor";
import {
  drawBrushStroke,
  makeHandLine,
  type BrushKind,
} from "./brushes";
import { createRng, hashString, hexToRgb, mixRgb, rgba } from "./rng";

interface MediumRecipe {
  fillBrush: BrushKind;
  outlineBrush: BrushKind;
  iconBrush: BrushKind;
  accentTint: string;
}

/**
 * Distinct hand-drawn art media assigned per color palette so sections differ
 * in BOTH color and brush medium (Oil pastel, Wax crayon, Star gouache, etc.).
 */
const COLOR_MEDIUM_MAP: Record<string, MediumRecipe> = {
  "#d97706": {
    fillBrush: "oil-pastel",
    outlineBrush: "charcoal-stick",
    iconBrush: "g-pen",
    accentTint: "#fde68a",
  },
  "#1d7f63": {
    fillBrush: "wax-crayon",
    outlineBrush: "graphite-pencil",
    iconBrush: "ink-brush",
    accentTint: "#a7f3d0",
  },
  "#1e7e8c": {
    fillBrush: "star-gouache",
    outlineBrush: "ink-brush",
    iconBrush: "g-pen",
    accentTint: "#bae6fd",
  },
  "#c24136": {
    fillBrush: "wax-crayon",
    outlineBrush: "charcoal-stick",
    iconBrush: "g-pen",
    accentTint: "#fecaca",
  },
  "#9c6324": {
    fillBrush: "star-gouache",
    outlineBrush: "ink-brush",
    iconBrush: "g-pen",
    accentTint: "#fde68a",
  },
};

const DEFAULT_RECIPE: MediumRecipe = {
  fillBrush: "oil-pastel",
  outlineBrush: "charcoal-stick",
  iconBrush: "g-pen",
  accentTint: "#fef3c7",
};

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0"))
      .join("")
  );
}

function shadeHex(hex: string, targetHex: string, amount: number): string {
  const mixed = mixRgb(hexToRgb(hex), hexToRgb(targetHex), amount);
  return rgbToHex(mixed.r, mixed.g, mixed.b);
}

function traceFacePath(
  ctx: CanvasRenderingContext2D,
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
) {
  ctx.beginPath();
  ctx.moveTo(quad[0].x, quad[0].y);
  ctx.lineTo(quad[1].x, quad[1].y);
  ctx.lineTo(quad[2].x, quad[2].y);
  ctx.lineTo(quad[3].x, quad[3].y);
  ctx.closePath();
}

/**
 * Generates hand-swept back-and-forth painting strokes filling a quad face
 * along a slightly randomized natural hand angle.
 */
function generateFaceBrushPaths(
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
  seed: number,
  rows: number,
): Point2D[][] {
  const rng = createRng(seed);
  const paths: Point2D[][] = [];
  // Quad corners: [0]=tl, [1]=tr, [2]=br, [3]=bl
  for (let r = 0; r < rows; r += 1) {
    const t = (r + 0.5) / rows;
    const jitterA = (rng() - 0.5) * 0.09;
    const jitterB = (rng() - 0.5) * 0.09;
    const tA = Math.max(0.04, Math.min(0.96, t + jitterA));
    const tB = Math.max(0.04, Math.min(0.96, t + jitterB));

    const left: Point2D = {
      x: quad[0].x + (quad[3].x - quad[0].x) * tA,
      y: quad[0].y + (quad[3].y - quad[0].y) * tA,
    };
    const right: Point2D = {
      x: quad[1].x + (quad[2].x - quad[1].x) * tB,
      y: quad[1].y + (quad[2].y - quad[1].y) * tB,
    };
    const from = r % 2 === 0 ? left : right;
    const to = r % 2 === 0 ? right : left;
    paths.push(makeHandLine(from, to, seed + r * 97, 2.2));
  }
  return paths;
}

function paintFace(
  ctx: CanvasRenderingContext2D,
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
  brush: BrushKind,
  color: string,
  accentColor: string,
  undercoat: string,
  seed: number,
  rows: number,
  brushSize: number,
) {
  ctx.save();
  traceFacePath(ctx, quad);
  ctx.clip();

  // Warm paper / dark canvas base undercoat so tiny brush gaps feel natural
  ctx.fillStyle = undercoat;
  ctx.fill();

  // Subtle wash so the face reads cohesively beneath dry-media tooth
  ctx.fillStyle = rgba(hexToRgb(color), brush === "star-gouache" ? 0.34 : 0.24);
  ctx.fill();

  const strokes = generateFaceBrushPaths(quad, seed, rows);
  strokes.forEach((line, idx) => {
    drawBrushStroke(ctx, brush, line, {
      color,
      accentColor,
      size: brushSize,
      opacity: brush === "wax-crayon" ? 0.92 : 0.88,
      seed: seed + idx * 131,
    });
  });

  // Extra cross-stroke pass for rich Star Gouache / Oil Pastel depth
  if (brush === "star-gouache") {
    const diag = makeHandLine(quad[0], quad[2], seed + 777, 4.5);
    drawBrushStroke(ctx, "star-gouache", diag, {
      color: accentColor,
      accentColor: color,
      size: brushSize * 1.15,
      opacity: 0.75,
      seed: seed + 779,
    });
  }

  ctx.restore();
}

function drawQuadOutline(
  ctx: CanvasRenderingContext2D,
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
  brush: BrushKind,
  color: string,
  size: number,
  seed: number,
  doublePass = true,
) {
  for (let i = 0; i < 4; i += 1) {
    const a = quad[i];
    const b = quad[(i + 1) % 4];
    const line = makeHandLine(a, b, seed + i * 53, 1.35);
    drawBrushStroke(ctx, brush, line, {
      color,
      size,
      opacity: 0.92,
      seed: seed + i * 71,
    });
    if (doublePass) {
      const ghost = makeHandLine(a, b, seed + 500 + i * 67, 1.9);
      drawBrushStroke(ctx, "graphite-pencil", ghost, {
        color,
        size: size * 0.65,
        opacity: 0.38,
        seed: seed + 500 + i * 89,
      });
    }
  }
}

function paintFrontIcon(
  ctx: CanvasRenderingContext2D,
  icon: PathIconKind,
  center: Point2D,
  brush: BrushKind,
  color: string,
  painted: boolean,
  seed: number,
) {
  const cx = center.x;
  const cy = center.y;
  const strokeSize = painted ? 3.2 : 2.6;

  const draw = (pts: Point2D[], size = strokeSize, offsetSeed = 0) => {
    drawBrushStroke(ctx, brush, pts, {
      color,
      size,
      opacity: 0.96,
      seed: seed + offsetSeed,
    });
  };

  ctx.save();
  if (painted) {
    ctx.shadowColor = "rgba(18, 12, 6, 0.38)";
    ctx.shadowBlur = 3;
    ctx.shadowOffsetY = 1.5;
  }

  switch (icon) {
    case "play": {
      const p1 = { x: cx - 11, y: cy - 14 };
      const p2 = { x: cx + 15, y: cy };
      const p3 = { x: cx - 11, y: cy + 14 };
      ctx.fillStyle = rgba(hexToRgb(color), painted ? 0.32 : 0.2);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
      draw(makeHandLine(p1, p2, seed + 1, 0.9), strokeSize, 1);
      draw(makeHandLine(p2, p3, seed + 2, 0.9), strokeSize, 2);
      draw(makeHandLine(p3, p1, seed + 3, 0.9), strokeSize, 3);
      break;
    }
    case "pencil": {
      const tip = { x: cx - 14, y: cy + 14 };
      const bodyA = { x: cx - 10, y: cy + 3 };
      const bodyB = { x: cx + 8, y: cy - 15 };
      const bodyC = { x: cx + 15, y: cy - 8 };
      const bodyD = { x: cx - 3, y: cy + 10 };
      draw(makeHandLine(tip, bodyA, seed + 1, 0.6), strokeSize, 1);
      draw(makeHandLine(bodyA, bodyB, seed + 2, 0.8), strokeSize, 2);
      draw(makeHandLine(bodyB, bodyC, seed + 3, 0.6), strokeSize, 3);
      draw(makeHandLine(bodyC, bodyD, seed + 4, 0.8), strokeSize, 4);
      draw(makeHandLine(bodyD, tip, seed + 5, 0.6), strokeSize, 5);
      draw(
        makeHandLine({ x: cx + 2, y: cy + 15 }, { x: cx + 16, y: cy + 15 }, seed + 6, 0.7),
        strokeSize * 0.8,
        6,
      );
      break;
    }
    case "spark": {
      const star: Point2D[] = [
        { x: cx, y: cy - 17 },
        { x: cx + 4.5, y: cy - 4.5 },
        { x: cx + 17, y: cy },
        { x: cx + 4.5, y: cy + 4.5 },
        { x: cx, y: cy + 17 },
        { x: cx - 4.5, y: cy + 4.5 },
        { x: cx - 17, y: cy },
        { x: cx - 4.5, y: cy - 4.5 },
        { x: cx, y: cy - 17 },
      ];
      ctx.fillStyle = rgba(hexToRgb(color), painted ? 0.3 : 0.18);
      ctx.beginPath();
      ctx.moveTo(star[0].x, star[0].y);
      for (let i = 1; i < star.length; i += 1) ctx.lineTo(star[i].x, star[i].y);
      ctx.fill();
      draw(star, strokeSize * 0.9, 10);
      break;
    }
    case "puzzle": {
      const cells: [number, number][] = [
        [-14, -14],
        [2, -14],
        [-14, 2],
        [2, 2],
      ];
      cells.forEach(([ox, oy], idx) => {
        const q: [Point2D, Point2D, Point2D, Point2D] = [
          { x: cx + ox, y: cy + oy },
          { x: cx + ox + 12, y: cy + oy },
          { x: cx + ox + 12, y: cy + oy + 12 },
          { x: cx + ox, y: cy + oy + 12 },
        ];
        ctx.fillStyle = rgba(hexToRgb(color), idx === 3 ? 0.36 : 0.16);
        traceFacePath(ctx, q);
        ctx.fill();
        drawQuadOutline(ctx, q, brush, color, strokeSize * 0.78, seed + idx * 41, false);
      });
      break;
    }
    case "compass": {
      const ring: Point2D[] = [];
      for (let i = 0; i <= 20; i += 1) {
        const a = (i / 20) * Math.PI * 2;
        ring.push({ x: cx + Math.cos(a) * 15, y: cy + Math.sin(a) * 15 });
      }
      draw(ring, strokeSize * 0.88, 20);
      const needle: Point2D[] = [
        { x: cx + 7, y: cy - 8 },
        { x: cx + 2, y: cy + 3 },
        { x: cx - 7, y: cy + 8 },
        { x: cx - 2, y: cy - 3 },
        { x: cx + 7, y: cy - 8 },
      ];
      ctx.fillStyle = rgba(hexToRgb(color), painted ? 0.34 : 0.22);
      ctx.beginPath();
      ctx.moveTo(needle[0].x, needle[0].y);
      for (let i = 1; i < needle.length; i += 1) ctx.lineTo(needle[i].x, needle[i].y);
      ctx.fill();
      draw(needle, strokeSize * 0.82, 25);
      break;
    }
    case "bolt": {
      const bolt: Point2D[] = [
        { x: cx + 3, y: cy - 17 },
        { x: cx - 12, y: cy + 1 },
        { x: cx - 1, y: cy + 1 },
        { x: cx - 4, y: cy + 17 },
        { x: cx + 12, y: cy - 2 },
        { x: cx + 1, y: cy - 2 },
        { x: cx + 3, y: cy - 17 },
      ];
      ctx.fillStyle = rgba(hexToRgb(color), painted ? 0.34 : 0.2);
      ctx.beginPath();
      ctx.moveTo(bolt[0].x, bolt[0].y);
      for (let i = 1; i < bolt.length; i += 1) ctx.lineTo(bolt[i].x, bolt[i].y);
      ctx.fill();
      draw(bolt, strokeSize * 0.88, 30);
      break;
    }
    case "crown": {
      const crown: Point2D[] = [
        { x: cx - 15, y: cy + 11 },
        { x: cx - 13, y: cy - 8 },
        { x: cx - 5, y: cy + 1 },
        { x: cx, y: cy - 13 },
        { x: cx + 5, y: cy + 1 },
        { x: cx + 13, y: cy - 8 },
        { x: cx + 15, y: cy + 11 },
        { x: cx - 15, y: cy + 11 },
      ];
      ctx.fillStyle = rgba(hexToRgb(color), painted ? 0.34 : 0.2);
      ctx.beginPath();
      ctx.moveTo(crown[0].x, crown[0].y);
      for (let i = 1; i < crown.length; i += 1) ctx.lineTo(crown[i].x, crown[i].y);
      ctx.fill();
      draw(crown, strokeSize * 0.9, 40);
      draw(
        makeHandLine({ x: cx - 14, y: cy + 15 }, { x: cx + 14, y: cy + 15 }, seed + 45, 0.7),
        strokeSize * 0.85,
        46,
      );
      break;
    }
    case "book": {
      const leftPage: Point2D[] = [
        { x: cx - 16, y: cy - 10 },
        { x: cx, y: cy - 6 },
        { x: cx, y: cy + 13 },
        { x: cx - 16, y: cy + 10 },
        { x: cx - 16, y: cy - 10 },
      ];
      const rightPage: Point2D[] = [
        { x: cx, y: cy - 6 },
        { x: cx + 16, y: cy - 10 },
        { x: cx + 16, y: cy + 10 },
        { x: cx, y: cy + 13 },
      ];
      draw(leftPage, strokeSize * 0.86, 50);
      draw(rightPage, strokeSize * 0.86, 55);
      break;
    }
    case "mic":
    case "headphones":
    case "speech":
    case "hive":
    default: {
      const hexPts: Point2D[] = [];
      for (let i = 0; i <= 6; i += 1) {
        const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
        hexPts.push({ x: cx + Math.cos(a) * 14, y: cy + Math.sin(a) * 14 });
      }
      draw(hexPts, strokeSize * 0.9, 60);
      break;
    }
  }

  ctx.restore();
}

export interface PaintCubeOptions {
  node: PathNode;
  dark: boolean;
  /** Optional debug overlay showing the exact top-face floor polygon & walkable bounds. */
  showFloorBounds?: boolean;
}

/**
 * Renders a genuinely hand-painted, non-repetitive 2.5D cube using the procedural
 * Canvas 2D brush library. Locked cubes render in raw graphite/charcoal sketch;
 * unlocked/completed cubes render in their section's brush medium + color.
 */
export function paintHandDrawnCube(
  canvas: HTMLCanvasElement,
  { node, dark, showFloorBounds = false }: PaintCubeOptions,
) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pixelSize = Math.round(CUBE_LOGICAL_SIZE * dpr);
  if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
    canvas.width = pixelSize;
    canvas.height = pixelSize;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, CUBE_LOGICAL_SIZE, CUBE_LOGICAL_SIZE);

  const nodeIndex = node.number - 1;
  const seed = hashString(`${node.id}-${node.number}-${node.color}`);
  const projection = getCubeProjection(nodeIndex);
  const painted = node.state !== "locked";
  const recipe = COLOR_MEDIUM_MAP[node.color.toLowerCase()] ?? DEFAULT_RECIPE;

  // Soft hand-sketched ground shadow beneath the cube
  ctx.save();
  const shadowGrad = ctx.createRadialGradient(84, 134, 8, 84, 134, 52);
  shadowGrad.addColorStop(0, dark ? "rgba(0,0,0,0.58)" : "rgba(41,34,26,0.22)");
  shadowGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(84, 134, 52, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (painted) {
    const paperUndercoat = dark ? "#18181d" : "#fffcf6";
    const topColor = shadeHex(node.color, "#fff8eb", 0.24);
    const frontColor = node.color;
    const sideColor = shadeHex(node.color, "#140f0a", 0.28);
    const outlineColor = dark
      ? shadeHex(node.color, "#fff6e8", 0.45)
      : shadeHex(node.color, "#1c140c", 0.56);

    // 1. Paint Top Floor Face (lighter, welcoming stage surface for the bear)
    paintFace(
      ctx,
      projection.topFace,
      recipe.fillBrush,
      topColor,
      recipe.accentTint,
      paperUndercoat,
      seed + 101,
      4,
      14,
    );

    // 2. Paint Right Side Face (deeper shaded volume)
    paintFace(
      ctx,
      projection.sideFace,
      recipe.fillBrush,
      sideColor,
      frontColor,
      paperUndercoat,
      seed + 202,
      5,
      13,
    );

    // 3. Paint Front Face (hero colored brush texture)
    paintFace(
      ctx,
      projection.frontFace,
      recipe.fillBrush,
      frontColor,
      recipe.accentTint,
      paperUndercoat,
      seed + 303,
      6,
      15.5,
    );

    // Subtle shaded charcoal cross-hatching on the right side for 3D depth
    const rng = createRng(seed + 404);
    for (let h = 0; h < 4; h += 1) {
      const t = 0.2 + h * 0.2 + (rng() - 0.5) * 0.04;
      const a: Point2D = {
        x:
          projection.sideFace[0].x +
          (projection.sideFace[3].x - projection.sideFace[0].x) * t,
        y:
          projection.sideFace[0].y +
          (projection.sideFace[3].y - projection.sideFace[0].y) * t,
      };
      const b: Point2D = {
        x:
          projection.sideFace[1].x +
          (projection.sideFace[2].x - projection.sideFace[1].x) * t,
        y:
          projection.sideFace[1].y +
          (projection.sideFace[2].y - projection.sideFace[1].y) * t,
      };
      drawBrushStroke(ctx, "graphite-pencil", makeHandLine(a, b, seed + 420 + h, 1), {
        color: dark ? "#070709" : "#221910",
        size: 1.4,
        opacity: 0.34,
        seed: seed + 440 + h,
      });
    }

    // Crisp hand-drawn rim on the top floor plane so the standing surface feels solid
    drawQuadOutline(
      ctx,
      projection.topFace,
      recipe.outlineBrush,
      outlineColor,
      2.6,
      seed + 505,
      true,
    );
    drawQuadOutline(
      ctx,
      projection.sideFace,
      recipe.outlineBrush,
      outlineColor,
      2.5,
      seed + 606,
      false,
    );
    drawQuadOutline(
      ctx,
      projection.frontFace,
      recipe.outlineBrush,
      outlineColor,
      2.8,
      seed + 707,
      true,
    );

    // Hand-drawn front-face activity icon in crisp warm white
    paintFrontIcon(
      ctx,
      node.icon,
      projection.frontCenter,
      recipe.iconBrush,
      "#fffdf8",
      true,
      seed + 808,
    );
  } else {
    // Locked cube: 100% opaque background-matched fills so the dashed trail never shows behind it.
    // The first cube of a locked section keeps its section's distinctive color outline & subtle tint.
    const hasSectionColor = node.color.toLowerCase() !== "#8b8d93";
    const topFill = hasSectionColor
      ? shadeHex(dark ? "#0f0f13" : "#fdfaf4", node.color, dark ? 0.16 : 0.11)
      : dark
        ? "#0f0f13"
        : "#fdfaf4";
    const frontFill = dark ? "#09090b" : "#fbf6ee";
    const sideFill = hasSectionColor
      ? shadeHex(dark ? "#121217" : "#f2eadc", node.color, dark ? 0.14 : 0.12)
      : dark
        ? "#121217"
        : "#f2eadc";
    const pencilColor = hasSectionColor
      ? node.color
      : dark
        ? "#767982"
        : "#8b8780";

    traceFacePath(ctx, projection.topFace);
    ctx.fillStyle = topFill;
    ctx.fill();

    traceFacePath(ctx, projection.sideFace);
    ctx.fillStyle = sideFill;
    ctx.fill();

    traceFacePath(ctx, projection.frontFace);
    ctx.fillStyle = frontFill;
    ctx.fill();

    drawQuadOutline(ctx, projection.topFace, "graphite-pencil", pencilColor, 2.4, seed + 11, true);
    drawQuadOutline(ctx, projection.sideFace, "graphite-pencil", pencilColor, 2.3, seed + 22, false);
    drawQuadOutline(ctx, projection.frontFace, "graphite-pencil", pencilColor, 2.6, seed + 33, true);

    paintFrontIcon(
      ctx,
      node.icon,
      projection.frontCenter,
      "graphite-pencil",
      pencilColor,
      false,
      seed + 44,
    );
  }

  // Optional debug gizmo showing the exact walkable floor surface & center anchor
  if (showFloorBounds) {
    ctx.save();
    traceFacePath(ctx, projection.floor.walkablePolygon);
    ctx.strokeStyle = "rgba(34, 197, 94, 0.9)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.stroke();

    ctx.fillStyle = "rgba(34, 197, 94, 0.95)";
    ctx.beginPath();
    ctx.arc(projection.floor.center.x, projection.floor.center.y, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
