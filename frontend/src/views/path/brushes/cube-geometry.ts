export interface Point2D {
  x: number;
  y: number;
}

export interface CubeProjection {
  variant: number;
  tiltDeg: number;
  frontFace: readonly [Point2D, Point2D, Point2D, Point2D];
  topFace: readonly [Point2D, Point2D, Point2D, Point2D];
  sideFace: readonly [Point2D, Point2D, Point2D, Point2D];
  frontCenter: Point2D;
}

/** Logical coordinate square used for high-DPI hand-drawn cube painting. */
export const CUBE_LOGICAL_SIZE = 160;

interface RawProjectionSpec {
  frontX: number;
  frontY: number;
  frontW: number;
  frontH: number;
  depthX: number;
  depthY: number;
  tiltDeg: number;
  skewTopX: number;
}

/**
 * Five varied oblique 2.5D cube silhouettes (proportions, depth angle, subtle tilt)
 * so consecutive cubes look hand-drawn rather than mechanically cloned.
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

function buildProjection(variant: number): CubeProjection {
  const spec = PROJECTION_SPECS[variant % PROJECTION_SPECS.length];
  const pivot: Point2D = {
    x: CUBE_LOGICAL_SIZE / 2,
    y: CUBE_LOGICAL_SIZE / 2,
  };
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

  return {
    variant,
    tiltDeg: spec.tiltDeg,
    frontFace,
    topFace,
    sideFace,
    frontCenter: polygonCenter(frontFace),
  };
}

const CUBE_PROJECTIONS: readonly CubeProjection[] = PROJECTION_SPECS.map((_, i) =>
  buildProjection(i),
);

export function getCubeProjection(nodeIndex: number): CubeProjection {
  const safeIndex =
    ((nodeIndex % CUBE_PROJECTIONS.length) + CUBE_PROJECTIONS.length) %
    CUBE_PROJECTIONS.length;
  return CUBE_PROJECTIONS[safeIndex];
}
