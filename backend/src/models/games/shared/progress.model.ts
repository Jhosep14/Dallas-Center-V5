import { rows, run } from "../../../db/queries";
import { requireAccount } from "../../auth/session";
import { getBlockSets, isGameCode } from "./content-registry";
import type { ProgressionLevel } from "./vocabulary.types";

export async function progressSnapshot(
  game: string,
  level: string,
  userId?: string,
) {
  const account = userId || (await requireAccount()).id;
  const attempts = await rows<any>(
    "SELECT * FROM game_results WHERE user_id=? AND game_code=? AND playable_level=? ORDER BY attempted_at",
    account,
    game,
    level,
  );
  const completed: Record<string, string[]> = {},
    failed: Record<string, string[]> = {};
  for (const attempt of attempts) {
    const key = String(attempt.block);
    completed[key] ??= [];
    failed[key] ??= [];
    if (attempt.passed) {
      if (!completed[key].includes(attempt.set_id))
        completed[key].push(attempt.set_id);
      failed[key] = failed[key].filter((id) => id !== attempt.set_id);
    } else if (
      !completed[key].includes(attempt.set_id) &&
      !failed[key].includes(attempt.set_id)
    )
      failed[key].push(attempt.set_id);
  }
  let block = 1;
  while (block < 4) {
    const total = isGameCode(game)
      ? getBlockSets(game, level as ProgressionLevel, block)?.sets.length || 8
      : 8;
    if (
      (completed[String(block)]?.length || 0) < Math.ceil(total * 0.85) ||
      (failed[String(block)]?.length || 0) > 0
    )
      break;
    block++;
  }
  return {
    level,
    block,
    completedSetIds: completed[String(block)] || [],
    failedSetIds: failed[String(block)] || [],
    completedSetIdsByBlock: completed,
    failedSetIdsByBlock: failed,
    reviewMode: Boolean(failed[String(block)]?.length),
    updatedAt: attempts.at(-1)?.attempted_at || new Date(0).toISOString(),
  };
}
export async function persistSnapshot(game: string, level: string) {
  const account = await requireAccount(),
    snapshot = await progressSnapshot(game, level, account.id);
  await run(
    "INSERT INTO game_progress(id,account_key,game_code,playable_level,current_block,completed_set_ids_json,failed_set_ids_json,review_mode,updated_at) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(account_key,game_code,playable_level) DO UPDATE SET current_block=excluded.current_block,completed_set_ids_json=excluded.completed_set_ids_json,failed_set_ids_json=excluded.failed_set_ids_json,review_mode=excluded.review_mode,updated_at=excluded.updated_at",
    `${account.id}:${game}:${level}`,
    account.id,
    game,
    level,
    snapshot.block,
    JSON.stringify(snapshot.completedSetIdsByBlock),
    JSON.stringify(snapshot.failedSetIdsByBlock),
    snapshot.reviewMode ? 1 : 0,
    snapshot.updatedAt,
  );
  return snapshot;
}
