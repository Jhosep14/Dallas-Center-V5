import { serveRound } from "../models/games/shared/rounds.model";

export async function meteorDefensePractice() {
  const { prepareDemo } =
    await import("../models/games/meteor-defense/demo.model");
  return serveRound("meteor-defense", "A1", "a1-meteors", prepareDemo());
}

export async function meteorDefenseDemo() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Local preview only.");
  const { prepareDemo } =
    await import("../models/games/meteor-defense/demo.model");
  return prepareDemo();
}
