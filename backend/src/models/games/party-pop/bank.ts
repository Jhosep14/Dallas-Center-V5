import { buildRound, type BandId, type Bank } from "./core.mjs";

// Explicit lazy imports keep the evidence-heavy banks out of the client bundle.
const loaders = {
  "pre-intermediate": () =>
    import("../shared/content/vocabulary/adjective-game/pre-intermediate.json"),
  intermediate: () =>
    import("../shared/content/vocabulary/adjective-game/intermediate.json"),
  advanced: () =>
    import("../shared/content/vocabulary/adjective-game/advanced.json"),
};

export async function loadRound(band: BandId, index: number) {
  const bank = (await loaders[band]()).default as Bank;
  if (index >= bank.sets.length)
    throw new RangeError("This set does not exist.");
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  return buildRound(bank, index, seed);
}
