import { randomUUID } from "node:crypto";
import { one, run } from "../../../db/queries";
import { cookies } from "../../../middleware/request-context";
import { getAppSession, limaDay } from "../../auth/session";
import type { AppSession } from "../../users.types";

// usage_events enforces one game per subject per Lima day. An admin reviews
// each play independently. Only the authenticated role can create this scope.
// Rounds and results still belong to the real account.
export function usageSubjectId(account: AppSession, requestId: string) {
  return account.role === "admin"
    ? "admin:" + JSON.stringify([account.id, requestId])
    : account.id;
}

export async function authorizeRound(game: string, usageId: string) {
  (await cookies()).set(`dallas-round-${game}`, usageId, {
    httpOnly: true,
    sameSite: "lax",
    maxAge: 86400,
    path: "/",
  });
}
export async function currentUsage(game: string) {
  const id = (await cookies()).get(`dallas-round-${game}`)?.value;
  const account = await getAppSession();
  const usage = await one<any>(
    "SELECT * FROM usage_events WHERE id=? AND game_code=? AND lima_day=?",
    id || "",
    game,
    limaDay(),
  );
  if (
    !usage ||
    (account
      ? usage.subject_type !== "user" ||
        usage.subject_id !== usageSubjectId(account, usage.request_id)
      : usage.subject_type !== "guest")
  )
    throw Object.assign(
      new Error("Start an authorized game session before loading a round."),
      { status: 403 },
    );
  return { ...usage, subject_id: account?.id ?? usage.subject_id };
}
/** The same play is returned on transport retries; a completed play cannot load a second set. */
export async function serveRound(
  game: string,
  level: string,
  setId: string,
  content: unknown,
) {
  const usage = await currentUsage(game);
  const existing = await one<any>(
    "SELECT * FROM game_rounds WHERE usage_id=?",
    usage.id,
  );
  if (existing) {
    if (existing.result_json)
      throw Object.assign(
        new Error("You have played this game today. Come back tomorrow."),
        { status: 429 },
      );
    if (existing.level !== level)
      throw Object.assign(
        new Error("This daily round has already started at another level."),
        { status: 409 },
      );
    return JSON.parse(existing.content_json);
  }
  await run(
    "INSERT OR IGNORE INTO game_rounds(id,usage_id,subject_id,game_code,level,set_id,content_json,created_at) VALUES(?,?,?,?,?,?,?,?)",
    randomUUID(),
    usage.id,
    usage.subject_id,
    game,
    level,
    setId,
    JSON.stringify(content),
    new Date().toISOString(),
  );
  return JSON.parse(
    (
      await one<any>(
        "SELECT content_json FROM game_rounds WHERE usage_id=?",
        usage.id,
      )
    ).content_json,
  );
}
