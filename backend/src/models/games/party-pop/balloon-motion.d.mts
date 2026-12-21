export type FieldBounds = {
  width: number;
  height: number;
  balloonWidth: number;
  balloonHeight: number;
};

export type BalloonBody = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  phase: number;
  entered: boolean;
};

export function launchBalloon(order: number, bounds: FieldBounds, entryX?: number): BalloonBody;
export function launchBurst(entries: { x: number; y: number }[], bounds: FieldBounds, firstOrder: number): BalloonBody[];
export function findBalloonEntry(bodies: BalloonBody[], bounds: FieldBounds, order: number): number | null;
export function findBurstEntries(bodies: BalloonBody[], bounds: FieldBounds, count: number): { x: number; y: number }[] | null;
export function advanceBalloons(bodies: BalloonBody[], bounds: FieldBounds, seconds: number): void;
