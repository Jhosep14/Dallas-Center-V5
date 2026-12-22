"use client";
import { createContext, useContext } from "react";
import type { ProgressionLevel } from "./vocabulary/vocabulary.types";

export type RoundSource = {
  level: ProgressionLevel;
  block: number;
  setId: string;
  content: unknown;
  report: (correct: number, total: number) => void;
  replay: () => void;
};

const RoundSourceContext = createContext<RoundSource | null>(null);
export const RoundSourceProvider = RoundSourceContext.Provider;
export const useRoundSource = () => useContext(RoundSourceContext);
