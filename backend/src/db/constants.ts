export const DATABASE_BINDING = "DB";
export const V5_NAMESPACE_MIGRATION = "approved-live-v5-namespace-2026-12-16";
export const SESSION_COOKIE = "dallas-v5-session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
export const LIMA_TIME_ZONE = "America/Lima";
export const LEARNING_LEVELS = [
  "A1",
  "A1+",
  "A2",
  "A2+",
  "B1",
  "B1+",
  "B2",
  "B2+",
] as const;
export function levelRank(value: string) {
  return LEARNING_LEVELS.indexOf(value as (typeof LEARNING_LEVELS)[number]);
}
export function isLearningLevel(
  value: unknown,
): value is (typeof LEARNING_LEVELS)[number] {
  return typeof value === "string" && levelRank(value) >= 0;
}
