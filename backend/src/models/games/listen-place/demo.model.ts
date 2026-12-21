import level from "../shared/content/vocabulary/levels/a1.json";
import tracks from "./bedroom.json";

export function bedroomSet() {
  const words = new Set(level.entries.map(({ word }) => word));
  const places = new Set(tracks.map((track) => track.place));
  const items = new Set(tracks.map((track) => track.word));
  if (tracks.length !== 7 || places.size !== 7 || items.size !== 7)
    throw new Error("The bedroom needs seven distinct items and destinations.");
  for (const word of [
    ...items,
    "bedroom",
    "bed",
    "chair",
    "door",
    "window",
    "table",
    "floor",
    "blue",
    "yellow",
    "red",
  ]) {
    if (!words.has(word)) throw new Error(`Missing A1 word: ${word}`);
  }
  return tracks.map((track, index) => ({
    ...track,
    audio: String(index + 1).padStart(2, "0") + ".mp3",
  }));
}
