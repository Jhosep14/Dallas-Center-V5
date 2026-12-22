import { serveRound } from "../models/games/shared/rounds.model";

export async function listenPlacePractice() {
  const { bedroomSet } =
    await import("../models/games/listen-place/demo.model");
  return serveRound("dragop", "A1", "a1-bedroom", bedroomSet());
}

export async function listenPlaceDemo() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Local preview only.");
  const { bedroomSet } =
    await import("../models/games/listen-place/demo.model");
  return bedroomSet();
}
