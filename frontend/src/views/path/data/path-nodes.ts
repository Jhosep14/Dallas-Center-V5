import type {
  PathActivityData,
  PathActivityState,
  PathUnitData,
} from "./path-types";

export type PathIconKind =
  | "play"
  | "mic"
  | "book"
  | "headphones"
  | "puzzle"
  | "pencil"
  | "spark"
  | "bolt"
  | "compass"
  | "speech"
  | "hive"
  | "crown";

export type PathEvaluationMedia =
  | {
      kind: "video";
      webmSrc: string;
      movSrc: string;
      posterSrc: string;
    }
  | {
      kind: "image";
      src: string;
    };

export interface PathSectionEvaluation {
  unitNumber: number;
  title: string;
  color: string;
  colorDark: string;
  media: PathEvaluationMedia;
  /** Horizontal placement (%) in the concave pocket opposite the section's C-arc. */
  xPercent: number;
  /** Vertical midpoint of the section in pixels. */
  yPx: number;
  side: "left" | "right";
}

export interface PathSection {
  number: number;
  title: string;
  color: string;
  colorDark: string;
  startY: number;
  evaluation: PathSectionEvaluation;
}

export interface PathNode {
  id: string;
  number: number;
  activity: PathActivityData;
  state: PathActivityState;
  color: string;
  icon: PathIconKind;
  xPercent: number;
  yPx: number;
  sketchVariant: 0 | 1 | 2 | 3;
  isMilestone: boolean;
}

export const PATH_STEP_Y = 114;
export const PATH_SECTION_GAP_Y = 104;
const TOP_PADDING = 92;
const BOTTOM_PADDING = 200;

const SECTION_COLORS = [
  ["#d97706", "#b45309"],
  ["#1d7f63", "#145e49"],
  ["#1e7e8c", "#155d68"],
  ["#c24136", "#962f26"],
  ["#9c6324", "#754818"],
] as const;
const LOCKED_COLORS = ["#8b8d93", "#6b6d73"] as const;

export const EVALUATION_MEDIA: readonly PathEvaluationMedia[] = [
  {
    kind: "video",
    webmSrc: "/assets/path/animations/saludando.webm",
    movSrc: "/assets/path/animations/saludando_safari.mov",
    posterSrc: "/assets/path/animations/saludando-poster.webp",
  },
  {
    kind: "image",
    src: "/assets/path/evaluations/unit-2-my-home.png",
  },
  {
    kind: "image",
    src: "/assets/path/evaluations/unit-3-my-stuff.png",
  },
  {
    kind: "image",
    src: "/assets/path/evaluations/unit-4-habits.png",
  },
] as const;

const GAME_ICONS: Record<
  NonNullable<PathActivityData["game"]>,
  PathIconKind
> = {
  "the-grammar": "pencil",
  "deep-vocabulary": "spark",
  "hidden-words": "puzzle",
  strands: "compass",
  "word-blast": "bolt",
};

function iconFor({ topic, game }: PathActivityData): PathIconKind {
  if (topic === "review") return "crown";
  return game ? GAME_ICONS[game] : "play";
}

/**
 * Per-section smooth C-arc:
 * - Always starts at exact center (50%) on the first node of a section
 * - Curves smoothly outward to one side (alternating right/left per section)
 * - Always returns to exact center (50%) on the final node of the section
 */
function curveXInUnit(
  activityIndex: number,
  unitLength: number,
  unitIndex: number,
): number {
  if (unitLength <= 1) return 50;
  const t = activityIndex / (unitLength - 1);
  const direction = unitIndex % 2 === 0 ? 1 : -1;
  const amplitude = 16.5;
  const x = 50 + direction * Math.sin(t * Math.PI) * amplitude;
  return Math.round(x * 10) / 10;
}

export function getEvaluationMedia(unitNumber: number): PathEvaluationMedia {
  const index = Math.max(0, unitNumber - 1) % EVALUATION_MEDIA.length;
  return EVALUATION_MEDIA[index];
}

export function buildPath(units: PathUnitData[]) {
  const sections: PathSection[] = [];
  const nodes: PathNode[] = [];
  let y = TOP_PADDING;

  units.forEach((unit, unitIndex) => {
    if (unitIndex) y += PATH_SECTION_GAP_Y;
    const palette = SECTION_COLORS[unitIndex % SECTION_COLORS.length];
    const [color, colorDark] = palette;
    const unitStartY = y;
    const count = unit.activities.length;

    unit.activities.forEach((activity, activityIndex) => {
      const index = nodes.length;
      const isFirstInUnit = activityIndex === 0;
      const nodeColor =
        activity.state === "locked" && !isFirstInUnit
          ? LOCKED_COLORS[0]
          : palette[0];

      nodes.push({
        id: activity.id,
        number: index + 1,
        activity,
        state: activity.state,
        color: nodeColor,
        icon: iconFor(activity),
        xPercent: curveXInUnit(activityIndex, count, unitIndex),
        yPx: y,
        sketchVariant: (index % 4) as 0 | 1 | 2 | 3,
        isMilestone: activity.topic === "review",
      });
      y += PATH_STEP_Y;
    });

    const unitEndY = Math.max(unitStartY, y - PATH_STEP_Y);
    const arcGoesRight = unitIndex % 2 === 0;
    const evaluationSide: "left" | "right" = arcGoesRight ? "left" : "right";

    sections.push({
      number: unit.number,
      title: unit.title,
      color,
      colorDark,
      startY: unitStartY,
      evaluation: {
        unitNumber: unit.number,
        title: unit.title,
        color,
        colorDark,
        media: getEvaluationMedia(unit.number),
        xPercent: arcGoesRight ? 23 : 77,
        yPx: Math.round((unitStartY + unitEndY) / 2),
        side: evaluationSide,
      },
    });
  });

  return { sections, nodes, height: y - PATH_STEP_Y + BOTTOM_PADDING };
}
