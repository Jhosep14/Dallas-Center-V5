/** Fisher-Yates shuffle that always returns a new array. */
export function shuffle<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
  }
  return result;
}

export type IndexedChoice<T> = { value: T; sourceIndex: number };

/** Stable first-render ordering for SSR; shuffle only after the client hydrates. */
export function indexChoices<T>(choices: readonly T[]): IndexedChoice<T>[] {
  return choices.map((value, sourceIndex) => ({ value, sourceIndex }));
}

/** Keep the original answer index while presenting the choices in a new order. */
export function shuffleChoices<T>(choices: readonly T[]): IndexedChoice<T>[] {
  return shuffle(indexChoices(choices));
}

export function shuffledIndices(length: number): number[] {
  return shuffle(Array.from({ length }, (_, index) => index));
}
