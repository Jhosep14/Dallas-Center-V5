export type StrandsWord = {
  word: string;
  isSpangram: boolean;
  definition?: string;
  coords: [number, number][]; // [row, col]
};

export type StrandsPuzzle = {
  theme: string;
  spangram: string;
  grid: string[][]; // 6 rows x 8 cols
  themeWords: StrandsWord[];
  progressionUnit?: number;
  blockId?: number;
  sourceUnitId?: string;
  sourceRefs?: Array<Record<string, unknown>>;
};
