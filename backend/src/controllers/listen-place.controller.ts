export async function listenPlaceDemo() {
  if (process.env.NODE_ENV === "production")
    throw new Error("Local preview only.");
  const { bedroomSet } =
    await import("../models/games/listen-place/demo.model");
  return bedroomSet();
}
