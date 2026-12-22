export interface Point2D {
  x: number;
  y: number;
}

export interface FloorBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
}

/**
 * Explicit ground/floor contract for a cube's top face.
 * Future bear animations (walk, turn, jump, sit, celebrate) can move within
 * `walkablePolygon` or normalized `(u, v)` coordinates without ever clipping off the cube.
 */
export interface CubeFloorSurface {
  /** Full top-face corners in clockwise order: [frontLeft, backLeft, backRight, frontRight]. */
  polygon: readonly [Point2D, Point2D, Point2D, Point2D];
  /** Inset safe-area polygon so character feet stay comfortably inside the cube edges. */
  walkablePolygon: readonly [Point2D, Point2D, Point2D, Point2D];
  /** Exact resting center of the top face in logical cube space (0..CUBE_LOGICAL_SIZE). */
  center: Point2D;
  /** Axis-aligned bounds of the walkable area. */
  bounds: FloorBounds;
  /** Safe margin fraction inset from the outer top-face edges. */
  marginRatio: number;
  /** Maps normalized floor coords u ∈ [-1, 1] (left→right), v ∈ [-1, 1] (back→front) to logical (x, y). */
  uvToLocal: (u: number, v: number) => Point2D;
  /** Checks whether a logical (x, y) point lies inside the walkable top-face floor. */
  containsPoint: (point: Point2D) => boolean;
  /** Clamps any logical (x, y) point back onto the walkable top-face floor. */
  clampToWalkable: (point: Point2D) => Point2D;
}

export interface CubeProjection {
  variant: number;
  /** Subtle per-cube hand-drawn proportion profile. */
  tiltDeg: number;
  frontFace: readonly [Point2D, Point2D, Point2D, Point2D];
  topFace: readonly [Point2D, Point2D, Point2D, Point2D];
  sideFace: readonly [Point2D, Point2D, Point2D, Point2D];
  frontCenter: Point2D;
  floor: CubeFloorSurface;
}

/** Logical coordinate square used for both brush painting and floor physics. */
export const CUBE_LOGICAL_SIZE = 160;
export const CUBE_DISPLAY_DESKTOP = 108;
export const CUBE_DISPLAY_MOBILE = 94;

interface RawProjectionSpec {
  frontX: number;
  frontY: number;
  frontW: number;
  frontH: number;
  depthX: number;
  depthY: number;
  tiltDeg: number;
  /** Slight organic corner offsets so each cube silhouette feels hand-built. */
  skewTopX: number;
}

/**
 * Five genuinely varied oblique 2.5D cube silhouettes (proportions, depth angle,
 * subtle tilt) so consecutive cubes don't look like the exact same cloned block.
 */
const PROJECTION_SPECS: readonly RawProjectionSpec[] = [
  {
    frontX: 24,
    frontY: 54,
    frontW: 80,
    frontH: 78,
    depthX: 30,
    depthY: -28,
    tiltDeg: -1.4,
    skewTopX: 0,
  },
  {
    frontX: 22,
    frontY: 56,
    frontW: 84,
    frontH: 74,
    depthX: 28,
    depthY: -29,
    tiltDeg: 1.8,
    skewTopX: 2,
  },
  {
    frontX: 26,
    frontY: 52,
    frontW: 76,
    frontH: 80,
    depthX: 32,
    depthY: -26,
    tiltDeg: -2.1,
    skewTopX: -2,
  },
  {
    frontX: 23,
    frontY: 55,
    frontW: 82,
    frontH: 76,
    depthX: 31,
    depthY: -30,
    tiltDeg: 1.1,
    skewTopX: 1,
  },
  {
    frontX: 25,
    frontY: 53,
    frontW: 78,
    frontH: 79,
    depthX: 29,
    depthY: -27,
    tiltDeg: -0.7,
    skewTopX: -1,
  },
];

function lerpPoint(a: Point2D, b: Point2D, t: number): Point2D {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function rotateAround(p: Point2D, pivot: Point2D, rad: number): Point2D {
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = p.x - pivot.x;
  const dy = p.y - pivot.y;
  return {
    x: pivot.x + dx * cos - dy * sin,
    y: pivot.y + dx * sin + dy * cos,
  };
}

function polygonCenter(
  poly: readonly [Point2D, Point2D, Point2D, Point2D],
): Point2D {
  return {
    x: (poly[0].x + poly[1].x + poly[2].x + poly[3].x) / 4,
    y: (poly[0].y + poly[1].y + poly[2].y + poly[3].y) / 4,
  };
}

function computeBounds(
  poly: readonly [Point2D, Point2D, Point2D, Point2D],
): FloorBounds {
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return { minX, maxX, minY, maxY, width: maxX - minX, height: maxY - minY };
}

function cross(o: Point2D, a: Point2D, b: Point2D): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function pointInConvexQuad(
  p: Point2D,
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
): boolean {
  let sign = 0;
  for (let i = 0; i < 4; i += 1) {
    const c = cross(quad[i], quad[(i + 1) % 4], p);
    if (Math.abs(c) < 1e-6) continue;
    const s = c > 0 ? 1 : -1;
    if (sign === 0) sign = s;
    else if (sign !== s) return false;
  }
  return true;
}

function closestPointOnSegment(p: Point2D, a: Point2D, b: Point2D): Point2D {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-6) return a;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  return { x: a.x + vx * t, y: a.y + vy * t };
}

function clampPointToConvexQuad(
  p: Point2D,
  quad: readonly [Point2D, Point2D, Point2D, Point2D],
): Point2D {
  if (pointInConvexQuad(p, quad)) return p;
  let best = quad[0];
  let bestDistSq = Infinity;
  for (let i = 0; i < 4; i += 1) {
    const candidate = closestPointOnSegment(p, quad[i], quad[(i + 1) % 4]);
    const dx = candidate.x - p.x;
    const dy = candidate.y - p.y;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = candidate;
    }
  }
  return best;
}

function buildProjection(variant: number): CubeProjection {
  const spec = PROJECTION_SPECS[variant % PROJECTION_SPECS.length];
  const pivot: Point2D = { x: CUBE_LOGICAL_SIZE / 2, y: CUBE_LOGICAL_SIZE / 2 };
  const rad = (spec.tiltDeg * Math.PI) / 180;

  const fl = rotateAround({ x: spec.frontX, y: spec.frontY }, pivot, rad);
  const fr = rotateAround(
    { x: spec.frontX + spec.frontW, y: spec.frontY },
    pivot,
    rad,
  );
  const br = rotateAround(
    { x: spec.frontX + spec.frontW, y: spec.frontY + spec.frontH },
    pivot,
    rad,
  );
  const bl = rotateAround(
    { x: spec.frontX, y: spec.frontY + spec.frontH },
    pivot,
    rad,
  );

  const btl = rotateAround(
    {
      x: spec.frontX + spec.depthX + spec.skewTopX,
      y: spec.frontY + spec.depthY,
    },
    pivot,
    rad,
  );
  const btr = rotateAround(
    {
      x: spec.frontX + spec.frontW + spec.depthX + spec.skewTopX,
      y: spec.frontY + spec.depthY,
    },
    pivot,
    rad,
  );
  const bbr = rotateAround(
    {
      x: spec.frontX + spec.frontW + spec.depthX,
      y: spec.frontY + spec.frontH + spec.depthY,
    },
    pivot,
    rad,
  );

  const frontFace: readonly [Point2D, Point2D, Point2D, Point2D] = [
    fl,
    fr,
    br,
    bl,
  ];
  const topFace: readonly [Point2D, Point2D, Point2D, Point2D] = [
    fl,
    btl,
    btr,
    fr,
  ];
  const sideFace: readonly [Point2D, Point2D, Point2D, Point2D] = [
    fr,
    btr,
    bbr,
    br,
  ];

  const center = polygonCenter(topFace);
  const marginRatio = 0.22;
  const walkablePolygon: readonly [Point2D, Point2D, Point2D, Point2D] = [
    lerpPoint(topFace[0], center, marginRatio),
    lerpPoint(topFace[1], center, marginRatio),
    lerpPoint(topFace[2], center, marginRatio),
    lerpPoint(topFace[3], center, marginRatio),
  ];

  const uvToLocal = (u: number, v: number): Point2D => {
    const cu = Math.max(-1, Math.min(1, u));
    const cv = Math.max(-1, Math.min(1, v));
    const tu = (cu + 1) / 2;
    const tv = (cv + 1) / 2;
    // Bilinear interpolation across the walkable top-face plane:
    // back edge = walkable[1] -> walkable[2], front edge = walkable[0] -> walkable[3]
    const back = lerpPoint(walkablePolygon[1], walkablePolygon[2], tu);
    const front = lerpPoint(walkablePolygon[0], walkablePolygon[3], tu);
    return lerpPoint(back, front, tv);
  };

  const floor: CubeFloorSurface = {
    polygon: topFace,
    walkablePolygon,
    center,
    bounds: computeBounds(walkablePolygon),
    marginRatio,
    uvToLocal,
    containsPoint: (point) => pointInConvexQuad(point, walkablePolygon),
    clampToWalkable: (point) => clampPointToConvexQuad(point, walkablePolygon),
  };

  return {
    variant,
    tiltDeg: spec.tiltDeg,
    frontFace,
    topFace,
    sideFace,
    frontCenter: polygonCenter(frontFace),
    floor,
  };
}

const CUBE_PROJECTIONS: readonly CubeProjection[] = PROJECTION_SPECS.map((_, i) =>
  buildProjection(i),
);

export function getCubeProjection(nodeIndex: number): CubeProjection {
  const safeIndex = ((nodeIndex % CUBE_PROJECTIONS.length) + CUBE_PROJECTIONS.length) % CUBE_PROJECTIONS.length;
  return CUBE_PROJECTIONS[safeIndex];
}

/**
 * Computes the exact CSS offset (dx, dy in px) from a cube's center to its
 * top-face floor center at a given rendered CSS box size.
 */
export function getFloorCenterOffsetPx(
  nodeIndex: number,
  displaySizePx: number,
): Point2D {
  const { floor } = getCubeProjection(nodeIndex);
  const scale = displaySizePx / CUBE_LOGICAL_SIZE;
  return {
    x: (floor.center.x - CUBE_LOGICAL_SIZE / 2) * scale,
    y: (floor.center.y - CUBE_LOGICAL_SIZE / 2) * scale,
  };
}

/* -------------------------------------------------------------------------- */
/* Light landing physics onto the cube's top-face floor                       */
/* -------------------------------------------------------------------------- */

export interface FloorLandingState {
  /** Height above the floor plane in px (<= 0; 0 means standing solidly on the floor). */
  yOffset: number;
  /** Vertical velocity in px/s. */
  vy: number;
  /** Subtle squash & stretch upon floor contact (returns to 1, 1 at rest). */
  scaleX: number;
  scaleY: number;
  /** True once the character has landed and is completely still on the floor. */
  settled: boolean;
}

const GRAVITY_PX = 2100;
const BOUNCE_RESTITUTION = 0.14;
const LANDING_DROP_HEIGHT = -34;

export function createRestingFloorState(): FloorLandingState {
  return {
    yOffset: 0,
    vy: 0,
    scaleX: 1,
    scaleY: 1,
    settled: true,
  };
}

export function createDropLandingState(): FloorLandingState {
  return {
    yOffset: LANDING_DROP_HEIGHT,
    vy: -90,
    scaleX: 0.96,
    scaleY: 1.05,
    settled: false,
  };
}

/**
 * Advances the vertical floor-contact physics by `dt` seconds.
 * Guarantees hard floor clamping (`yOffset <= 0`) and cleanly stops at rest.
 */
export function stepLandingPhysics(
  state: FloorLandingState,
  dt: number,
): FloorLandingState {
  if (state.settled) return state;

  const clampedDt = Math.min(dt, 0.04);
  let vy = state.vy + GRAVITY_PX * clampedDt;
  let yOffset = state.yOffset + vy * clampedDt;
  let scaleX = state.scaleX + (1 - state.scaleX) * Math.min(1, clampedDt * 18);
  let scaleY = state.scaleY + (1 - state.scaleY) * Math.min(1, clampedDt * 18);

  // Hit the top-face floor boundary (yOffset === 0)
  if (yOffset >= 0) {
    yOffset = 0;
    const impactSpeed = Math.abs(vy);
    if (impactSpeed > 110) {
      vy = -impactSpeed * BOUNCE_RESTITUTION;
      const squash = Math.min(0.08, impactSpeed / 5200);
      scaleX = 1 + squash;
      scaleY = 1 - squash;
    } else {
      vy = 0;
    }
  }

  const settled =
    yOffset === 0 &&
    Math.abs(vy) < 1 &&
    Math.abs(scaleX - 1) < 0.004 &&
    Math.abs(scaleY - 1) < 0.004;

  if (settled) {
    return createRestingFloorState();
  }

  return { yOffset, vy, scaleX, scaleY, settled: false };
}
