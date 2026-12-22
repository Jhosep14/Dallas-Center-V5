import {
  LEARNING_LEVELS,
  isLearningLevel,
  levelRank,
} from "../../db/constants";
import { rows, run } from "../../db/queries";
import { getAppSession, requireAccount } from "../auth/session";
import type { AppSession, LearningLevel } from "../users.types";
import { pathRound } from "./rounds";
import { PATH_UNITS } from "./units";

const PASS_RATE = 0.8;

const failure = (message: string, status: number) =>
  Object.assign(new Error(message), { status });

function canOpenLevel(session: AppSession | null, level: LearningLevel) {
  if (!session) return false;
  return (
    session.role === "admin" || levelRank(level) <= levelRank(session.level)
  );
}

function defaultLevel(session: AppSession | null): LearningLevel {
  const rank = levelRank(session?.level ?? "A1");
  return (
    LEARNING_LEVELS.slice(0, rank + 1).findLast((level) => PATH_UNITS[level]) ??
    "A1"
  );
}

async function completedIds(userId: string) {
  const completed = await rows<{ activity_id: string }>(
    "SELECT activity_id FROM path_progress WHERE user_id=?",
    userId,
  );
  return new Set(completed.map((row) => row.activity_id));
}

function unitsWithState(
  level: LearningLevel,
  open: boolean,
  done: Set<string>,
) {
  let unlocked = open;
  return (PATH_UNITS[level] ?? []).map((unit) => ({
    ...unit,
    activities: unit.activities.map((activity) => {
      const complete = open && done.has(activity.id);
      const state = complete ? "done" : unlocked ? "open" : "locked";
      unlocked &&= complete;
      return { ...activity, state };
    }),
  }));
}

export async function readPath(requested: string | null) {
  const session = await getAppSession();
  const level = isLearningLevel(requested) ? requested : defaultLevel(session);
  const open = canOpenLevel(session, level);
  if (requested && !open)
    throw failure("This level is locked.", session ? 403 : 401);
  const done = session ? await completedIds(session.id) : new Set<string>();
  return {
    level,
    levels: LEARNING_LEVELS.map((id) => ({
      id,
      locked: !canOpenLevel(session, id),
    })),
    units: unitsWithState(level, open, done),
  };
}

async function openActivity(id: unknown) {
  const session = await requireAccount();
  if (!session.onboardingComplete)
    throw failure("Complete your learner profile first.", 403);
  const level = LEARNING_LEVELS.find((item) =>
    PATH_UNITS[item]?.some((unit) =>
      unit.activities.some((activity) => activity.id === id),
    ),
  );
  if (!level) throw failure("Unknown activity.", 404);
  const units = unitsWithState(
    level,
    canOpenLevel(session, level),
    await completedIds(session.id),
  );
  const unit = units.find((item) =>
    item.activities.some((activity) => activity.id === id),
  )!;
  const activity = unit.activities.find((item) => item.id === id)!;
  if (activity.state === "locked")
    throw failure("Complete the previous activity first.", 403);
  return { session, level, unit, activity };
}

export async function readActivity(id: string | null) {
  const { level, unit, activity } = await openActivity(id);
  return {
    level,
    unit: { number: unit.number, title: unit.title },
    activity,
    round: activity.game ? pathRound(activity.game, level, unit) : null,
  };
}

export async function completeActivity(input: any) {
  const { session, activity } = await openActivity(input?.id);
  if (activity.kind === "game") {
    const { correct, total } = input;
    if (
      !Number.isInteger(correct) ||
      !Number.isInteger(total) ||
      total < 1 ||
      correct < 0 ||
      correct > total
    )
      throw failure("Invalid game result.", 400);
    if (correct / total < PASS_RATE) return { completed: false };
  }
  await run(
    "INSERT OR IGNORE INTO path_progress(user_id,activity_id,completed_at) VALUES(?,?,?)",
    session.id,
    activity.id,
    new Date().toISOString(),
  );
  return { completed: true };
}
