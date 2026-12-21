import { getAppSession } from "../models/auth/session";
import { loadRound } from "../models/games/party-pop/bank";
import {
  BANDS,
  canPlay,
  type BandId,
} from "../models/games/party-pop/core.mjs";
import { serveRound } from "../models/games/shared/rounds.model";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const band = params.get("band") ?? "pre-intermediate";
  const rawIndex = params.get("set") ?? "0";
  const index = Number(rawIndex);
  if (
    !BANDS.some((item) => item.id === band) ||
    !/^\d{1,3}$/.test(rawIndex) ||
    !Number.isInteger(index)
  ) {
    return Response.json(
      { error: "Choose a valid difficulty and set." },
      { status: 400 },
    );
  }
  const preview =
    process.env.NODE_ENV === "development" && params.get("preview") === "1";
  try {
    const session = await getAppSession();
    if (
      !canPlay(band, session?.level, {
        preview,
        developer: session?.role === "admin",
      })
    ) {
      const unlock = BANDS.find((item) => item.id === band)?.unlock;
      return Response.json(
        {
          error: session
            ? `This difficulty unlocks at ${unlock}.`
            : "Sign in with a B1 or higher account to play.",
        },
        { status: session ? 403 : 401 },
      );
    }
    const round = await loadRound(band as BandId, index);
    return Response.json(
      await serveRound(
        "party-pop",
        session?.level || "B1",
        String(round.index),
        { round },
      ),
      { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } },
    );
  } catch (error) {
    if (error instanceof Error && "status" in error)
      return Response.json(
        { error: error.message },
        { status: Number(error.status) },
      );
    if (error instanceof RangeError)
      return Response.json(
        { error: "This set does not exist." },
        { status: 404 },
      );
    console.error("Party Pop round unavailable", error);
    return Response.json(
      { error: "The balloons could not load. Please try again." },
      { status: 503 },
    );
  }
}
