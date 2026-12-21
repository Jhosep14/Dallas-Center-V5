export const sprites = {
  cat: 0,
  bag: 1,
  camera: 2,
  book: 3,
  "water bottle": 4,
  "T-shirt": 5,
  apple: 6,
};
export type Item = keyof typeof sprites;
export type Point = { x: number; y: number };
export type Answer = Point & { word: Item };
export type Mode = "practice" | "assessment";
export type Track = {
  word: Item;
  place: keyof typeof accepts;
  english: string;
  spanish: string;
  audio: string;
};

// A piece keeps the same scale everywhere, regardless of what it is over.
export const widths: Record<Item, number> = {
  cat: 15,
  bag: 12,
  camera: 8.4,
  book: 9,
  "water bottle": 10,
  "T-shirt": 15.5,
  apple: 5.8,
};

export function relativePoint(
  rect: DOMRect,
  clientX: number,
  clientY: number,
): Point | null {
  const x = ((clientX - rect.left) / rect.width) * 100;
  const y = ((clientY - rect.top) / rect.height) * 100;
  return x < 0 || x > 100 || y < 0 || y > 100 ? null : { x, y };
}

// Grading only. Test the center of the released item against the visible
// furniture, with some leeway for the item height and touch input.
const accepts = {
  bed: ({ x, y }: Point) =>
    x <= 25 && y >= 33 && y < 92 && x + Math.max(0, y - 55) * 0.28 <= 25,
  chair: ({ x, y }: Point) => x >= 57 && x <= 75 && y >= 34 && y <= 57,
  door: ({ x, y }: Point) => x >= 23 && x <= 39 && y >= 28 && y <= 66,
  table: ({ x, y }: Point) => x >= 77 && y >= 26 && y <= 43 + (x - 77) * 0.25,
  window: ({ x, y }: Point) =>
    x >= 41 && x <= 80 && y <= 45 && (x < 59 || x > 73 || y < 36),
  under: ({ x, y }: Point) => x >= 76 && y >= 46 && y <= 78,
  floor: ({ x, y }: Point) =>
    x >= 20 && x <= 69 && y >= 56 && y <= 99 && (x < 58 || y >= 62),
};

export function matches(track: Track, answer: Answer) {
  return answer.word === track.word && accepts[track.place](answer);
}

export function shuffle(tracks: Track[]) {
  const words = tracks.map((t) => t.word);
  for (let i = words.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [words[i], words[j]] = [words[j], words[i]];
  }
  return words;
}
