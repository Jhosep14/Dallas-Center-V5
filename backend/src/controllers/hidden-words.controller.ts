export async function hiddenWordsDemo() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Local preview only.");
  const { hiddenWordsRounds } =
    await import("../models/games/hidden-words/demo.model");
  return hiddenWordsRounds();
}
