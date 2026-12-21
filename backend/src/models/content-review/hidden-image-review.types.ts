import type { ProgressionLevel } from "../games/shared/vocabulary.types";
import type { BrowserImageCandidate, BrowserImageReviewStatus } from "./types";

export type HiddenWordImageOccurrence = {
  level: ProgressionLevel;
  block: number;
  setId: string;
  termId: string;
  topic: string | null;
  src: string;
  alt: string;
  creator: string | null;
  license: string | null;
};
export type HiddenWordLegacySelection = {
  provider: string;
  id: string;
  previewUrl: string;
  imageUrl: string;
  sourceUrl: string;
  alt: string;
  creator: string;
  creatorUrl?: string;
  license: string;
  candidateIndex: number;
};
export type HiddenWordImageReview = {
  wordKey: string;
  originalWord: string;
  word: string;
  wordEdited: boolean;
  occurrenceCount: number;
  levels: ProgressionLevel[];
  occurrences: HiddenWordImageOccurrence[];
  currentImage: {
    src: string;
    alt: string;
    creator: string | null;
    license: string | null;
  } | null;
  searchQuery: string;
  status: BrowserImageReviewStatus;
  candidates: BrowserImageCandidate[];
  selectedCandidate: BrowserImageCandidate | null;
  legacySelectedCandidate: HiddenWordLegacySelection | null;
  updatedAt: string | null;
};
