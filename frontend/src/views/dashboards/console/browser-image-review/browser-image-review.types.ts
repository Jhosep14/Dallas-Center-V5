import type { ProgressionLevel } from "@/views/games/shared/vocabulary/vocabulary.types";

export type BrowserImageProvider = "unsplash" | "pexels";
export type BrowserImageReviewStatus = "pending" | "approved" | "discarded";

export type BrowserImageCandidate = {
  provider: BrowserImageProvider;
  id: string;
  previewUrl: string;
  imageUrl: string;
  sourceUrl: string;
  alt: string;
  creator: string;
  creatorUrl?: string;
  license: string;
  downloadLocation?: string;
};

export type BrowserCurrentImage = {
  src: string;
  alt: string;
  creator: string;
  license: string;
};

export type BrowserImageReviewReading = {
  setId: string;
  level: ProgressionLevel;
  block: number;
  title: string;
  format: string;
  readingWordCount: number;
  readingParagraphs: string[];
  currentImage: BrowserCurrentImage | null;
  searchQuery: string;
  status: BrowserImageReviewStatus;
  candidates: BrowserImageCandidate[];
  selectedCandidate: BrowserImageCandidate | null;
  updatedAt: string | null;
};
