export type ProgressionRecord = {
  progressionUnit?: number;
  blockId?: number;
  sourceUnitId?: string;
};

export const progressionBlock = (progressionUnit: number) =>
  Math.ceil(progressionUnit / 3);

export function orderWithinProgression<T extends ProgressionRecord>(
  records: readonly T[],
  blockId: number,
): number[] {
  const inBlock = records
    .map((record, index) => ({ record, index }))
    .filter(
      ({ record }) => progressionBlock(record.progressionUnit ?? 1) === blockId,
    );
  const fallback = inBlock.length
    ? inBlock
    : records.map((record, index) => ({ record, index }));
  return fallback
    .sort(
      (left, right) =>
        (left.record.progressionUnit ?? 1) -
        (right.record.progressionUnit ?? 1),
    )
    .map(({ index }) => index);
}

export function nextProgressionBlock(current: number) {
  return Math.min(4, current + 1);
}
