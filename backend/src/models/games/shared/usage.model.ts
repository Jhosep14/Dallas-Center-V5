import { randomUUID } from "node:crypto";
import { batch, one } from "../../../db/queries";
import { getAppSession, limaDay, sha256 } from "../../auth/session";
import { persistSnapshot } from "./progress.model";
import { GAME_IDS, PRACTICE_GAME_IDS } from "./catalog";
export async function startGame(input: any) {
  const game = input.gameId;
  if (!GAME_IDS.includes(game)) throw new Error("Unknown game.");
  const s = await getAppSession();
  if (s && !s.onboardingComplete)
    return {
      allowed: false,
      onboardingRequired: true,
      error: "Complete your first-login form before playing.",
    };
  if (
    typeof input.requestId !== "string" ||
    input.requestId.length < 10 ||
    input.requestId.length > 120
  )
    throw new Error("Invalid round request.");
  const subjectType = s ? "user" : "guest";
  if (
    !s &&
    (typeof input.deviceToken !== "string" ||
      input.deviceToken.length < 20 ||
      input.deviceToken.length > 200)
  )
    throw new Error("A guest browser token is required.");
  const subjectId = s ? s.id : await sha256(input.deviceToken),
    day = limaDay();
  const existing = await one<any>(
    "SELECT * FROM usage_events WHERE request_id=?",
    input.requestId,
  );
  if (existing) {
    if (
      existing.subject_id !== subjectId ||
      existing.subject_type !== subjectType ||
      existing.game_code !== game ||
      existing.lima_day !== day
    )
      throw new Error("This round belongs to another request.");
    return { allowed: true, consumed: false, usageId: existing.id };
  }
  const id = randomUUID(),
    now = new Date().toISOString();
  await batch([
    [
      "INSERT OR IGNORE INTO usage_events(id,request_id,subject_type,subject_id,game_code,lima_day,started_at) SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM usage_events WHERE subject_type=? AND subject_id=? AND game_code=? AND lima_day=?) AND (?='user' OR (SELECT COUNT(*) FROM usage_events WHERE subject_type='guest' AND subject_id=? AND lima_day=?)<2)",
      id,
      input.requestId,
      subjectType,
      subjectId,
      game,
      day,
      now,
      subjectType,
      subjectId,
      game,
      day,
      subjectType,
      subjectId,
      day,
    ],
  ]);
  const accepted = await one<any>(
    "SELECT * FROM usage_events WHERE request_id=?",
    input.requestId,
  );
  if (!accepted)
    return {
      allowed: false,
      consumed: false,
      remaining: 0,
      error: s
        ? "You have already played this game today. Come back tomorrow."
        : "Guests can play two different games each day, once each. Sign in to play each game once daily.",
    };
  return {
    allowed: true,
    consumed: true,
    usageId: id,
    remaining: s
      ? 0
      : Math.max(
          0,
          2 -
            Number(
              (
                await one<any>(
                  "SELECT COUNT(*) AS n FROM usage_events WHERE subject_type='guest' AND subject_id=? AND lima_day=?",
                  subjectId,
                  day,
                )
              )?.n,
            ),
        ),
    resetTimeZone: "America/Lima",
  };
}
export async function saveProgress(input: any) {
  const s = await getAppSession();
  if (!s) return { accepted: true, persisted: false };
  if (
    !GAME_IDS.includes(input.game) ||
    PRACTICE_GAME_IDS.includes(input.game) ||
    !Number.isInteger(input.block) ||
    input.block < 1 ||
    input.block > 4
  )
    throw new Error("Invalid game progress.");
  const assigned = s.assignedGameLevels[input.game];
  if (
    s.role !== "admin" &&
    (assigned
      ? input.level !== assigned
      : s.hasClassAccess
        ? ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"].indexOf(
            input.level,
          ) >
          ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"].indexOf(s.level)
        : input.level !== s.level)
  )
    throw new Error("This game level is not assigned to you.");
  const usage = await one<any>(
    "SELECT id FROM usage_events WHERE subject_type='user' AND subject_id=? AND game_code=? AND lima_day=?",
    s.id,
    input.game,
    limaDay(),
  );
  if (!usage)
    throw new Error("Start a valid game round before saving progress.");
  const a = input.attempt,
    now = new Date().toISOString();
  const round = await one<any>(
    "SELECT * FROM game_rounds WHERE usage_id=?",
    usage.id,
  );
  if (!round || round.level !== input.level || (a && round.set_id !== a.setId))
    throw new Error("This result does not belong to your authorized exercise.");
  const queries: Array<[string, ...unknown[]]> = [];
  if (round.result_json) return { accepted: true, persisted: true };
  if (a) {
    if (
      !Number.isInteger(a.correct) ||
      !Number.isInteger(a.total) ||
      a.total < 1 ||
      a.correct < 0 ||
      a.correct > a.total ||
      a.total > 10000
    )
      throw new Error("Invalid game result.");
    queries.push([
      "INSERT OR IGNORE INTO game_results(id,user_id,game_code,playable_level,block,set_id,score,max_score,passed,attempted_at) VALUES(?,?,?,?,?,?,?,?,?,?)",
      usage.id,
      s.id,
      input.game,
      input.level,
      a.block || input.block,
      String(a.setId).slice(0, 180),
      a.correct,
      a.total,
      a.correct / a.total >= 0.85 ? 1 : 0,
      now,
    ]);
    queries.push([
      "UPDATE game_rounds SET result_json=? WHERE usage_id=? AND result_json IS NULL",
      JSON.stringify({
        correct: a.correct,
        total: a.total,
        verification: "legacy-client-reported",
      }),
      usage.id,
    ]);
  }
  if (queries.length) await batch(queries);
  const snapshot = await persistSnapshot(input.game, input.level);
  return { accepted: true, persisted: true, snapshot };
}
