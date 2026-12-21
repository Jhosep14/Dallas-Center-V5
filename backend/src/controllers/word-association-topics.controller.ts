import {
  TOPICS_VERSION,
  WORD_TOPICS,
} from "../models/games/word-association/topics";

export async function GET() {
  return Response.json({
    topics: WORD_TOPICS,
    version: TOPICS_VERSION,
    durationMs: 60_000,
  });
}
