import { serveRound } from "../models/games/shared/rounds.model";

export async function wordBlastPractice() {
  const { wordBlastDeck } =
    await import("../models/games/word-blast/demo.model");
  return serveRound(
    "word-blast",
    "A1",
    "a1-rooms-and-furniture",
    wordBlastDeck(),
  );
}

export async function wordBlastDemo() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Local preview only.");
  const { wordBlastDeck } =
    await import("../models/games/word-blast/demo.model");
  return wordBlastDeck();
}
