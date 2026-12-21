import { emptyHidden } from "@/views/games/empty-content";
import type { VocabularyImageId } from "@/views/games/shared/vocabulary/assets/vocabularyImages";

export type MemoryPicture = {
  id: string;
  word: string;
  label: string;
  imageId?: VocabularyImageId;
  imageSrc?: string;
  imageAlt?: string;
  imageCaption?: string;
  imageCreator?: string;
  imageLicense?: string;
  imageLicenseUrl?: string;
  imageSourceUrl?: string;
  topic?: string;
  sourceUnitId?: string;
  progressionUnit?: number;
  blockId?: number;
  sourceRefs?: Array<Record<string, unknown>>;
};

export type DollStageData = {
  stage: number;
  dollName: string;
  dollColor: string;
  mode: "desktop_cards" | "photo_grid";
  pictures: MemoryPicture[];
};

export type HiddenTopicPool = {
  topic: string;
  pictures: MemoryPicture[];
};

export type HiddenVocabularyContent = {
  stages: DollStageData[];
  topicPools?: HiddenTopicPool[];
  topicPoolMap?: Record<string, MemoryPicture[]>;
  progression?: Array<Record<string, unknown>>;
  sourceRefs?: Array<Record<string, unknown>>;
  assetStatus?: string;
  wordPool?: Array<{ term_id: string; english: string; spanish?: string }>;
  rounds?: string[][];
};

export const hiddenVocabularyContent =
  emptyHidden.content as HiddenVocabularyContent;
export const dollStages: DollStageData[] = hiddenVocabularyContent.stages;
