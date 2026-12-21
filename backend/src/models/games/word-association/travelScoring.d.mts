import type { Segment } from "./core.mjs";

export type TravelScoreEntry = {
  word: string;
  cefr: string | null;
  place: boolean;
  similarity: number;
  multiplier: number;
  milliPoints: number;
};

export type TravelDecision =
  | { status: "accepted"; entry: TravelScoreEntry }
  | { status: "off-topic" | "unchecked" | "excluded" };

type TravelScoreRow = {
  spoken: string;
  milliPoints: number;
} & (
  | { status: "accepted" | "duplicate" | "place-limit"; entry: TravelScoreEntry }
  | { status: "off-topic" | "unchecked"; entry: null }
);

export const TRAVEL_SCORING_TOPIC: string;
export function travelTerms(text: string): string[];
export function travelFeedbackTerms(text: string, topicId?: string): string[];
export function travelFeedbackShard(word: string, topicId?: string): number | null;
export function travelLexiconShard(word: string): number;
export function travelCandidateForms(segments: Segment[], topicId?: string): string[];
export function scoreTravelRound(segments: Segment[], extra?: Map<string, TravelDecision>, topicId?: string, version?: string): {
  version: string;
  count: number;
  milliPoints: number;
  rows: TravelScoreRow[];
};
