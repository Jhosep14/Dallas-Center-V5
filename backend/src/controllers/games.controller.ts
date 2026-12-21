import { progressSnapshot } from "../models/games/shared/progress.model";
import { authorizeRound } from "../models/games/shared/rounds.model";
import { saveProgress, startGame } from "../models/games/shared/usage.model";

export async function usage(r: Request) {
  const input: any = await r.json();
  const data = await startGame(input);
  if (data.allowed && data.usageId)
    await authorizeRound(input.gameId, data.usageId);
  return Response.json(data, {
    status: data.allowed ? 200 : data.onboardingRequired ? 403 : 429,
  });
}
export async function progress(r: Request) {
  return Response.json(await saveProgress(await r.json()));
}

export async function readProgress(request: Request) {
  const query = new URL(request.url).searchParams;
  return Response.json({
    snapshot: await progressSnapshot(
      query.get("game") || "",
      query.get("level") || "",
    ),
  });
}
