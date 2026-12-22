import { databaseErrorResponse, getDatabase } from "../db/client";
import { getAppSession, sha256 } from "../models/auth/session";
import { usageSubjectId } from "../models/games/shared/rounds.model";
import { validateResult } from "../models/games/word-association/core.mjs";
import topicReferences from "../models/games/word-association/topic-references.json";
import { WORD_TOPICS } from "../models/games/word-association/topics";
import { resolveTravelTerms } from "../models/games/word-association/travelRelevance";
import {
  scoreTravelRound,
  TRAVEL_SCORING_TOPIC,
} from "../models/games/word-association/travelScoring.mjs";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return Response.json({ error: "Invalid request origin." }, { status: 403 });
  try {
    // Check both the declared and actual size before parsing or touching storage.
    if (Number(request.headers.get("content-length") ?? 0) > 65_536)
      return Response.json(
        { error: "Round result is too large." },
        { status: 413 },
      );
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > 65_536)
      return Response.json(
        { error: "Round result is too large." },
        { status: 413 },
      );
    let body;
    let result;
    try {
      body = JSON.parse(raw);
      result = validateResult(
        body,
        WORD_TOPICS.map((topic) => topic.id),
      );
    } catch (error) {
      return Response.json(
        { error: error instanceof Error ? error.message : "Invalid result." },
        { status: 400 },
      );
    }
    const session = await getAppSession();
    const deviceToken =
      typeof body.deviceToken === "string" ? body.deviceToken : "";
    if (!session && (deviceToken.length < 20 || deviceToken.length > 200))
      return Response.json(
        { error: "A valid game session is required." },
        { status: 401 },
      );
    const subjectType = session ? "user" : "guest";
    const subjectId = session?.id ?? (await sha256(deviceToken));
    const database = await getDatabase();
    const usage = await database
      .prepare(
        "SELECT id FROM usage_events WHERE request_id = ? AND subject_type = ? AND subject_id = ? AND game_code = ?",
      )
      .bind(
        result.requestId,
        subjectType,
        session ? usageSubjectId(session, result.requestId) : subjectId,
        "word-association",
      )
      .first();
    if (!usage)
      return Response.json(
        { error: "Start an authorized game session before saving." },
        { status: 403 },
      );
    const resultHash = await sha256(JSON.stringify(result));
    const travel = result.topicId === TRAVEL_SCORING_TOPIC;
    const readSavedRound = () =>
      database
        .prepare(
          `SELECT rounds.subject_type, rounds.subject_id, rounds.result_hash,
      rounds.word_count, rounds.words_json, scores.score_json
      FROM word_association_rounds AS rounds LEFT JOIN word_association_travel_scores AS scores ON scores.round_id = rounds.id
      WHERE rounds.id = ?`,
        )
        .bind(result.id)
        .first<{
          subject_type: string;
          subject_id: string;
          result_hash: string;
          word_count: number;
          words_json: string;
          score_json: string | null;
        }>();
    const conflict = () =>
      Response.json(
        { error: "This round already has a different saved result." },
        { status: 409 },
      );
    const savedResponse = (
      saved: NonNullable<Awaited<ReturnType<typeof readSavedRound>>>,
    ) => {
      if (
        saved.subject_type !== subjectType ||
        saved.subject_id !== subjectId ||
        saved.result_hash !== resultHash
      )
        return conflict();
      const payload = saved.score_json
        ? JSON.parse(saved.score_json)
        : { count: saved.word_count, words: JSON.parse(saved.words_json) };
      return Response.json(
        { persisted: true, id: result.id, ...payload },
        { headers: { "Cache-Control": "no-store" } },
      );
    };
    const oldRound = await readSavedRound();
    if (oldRound) return savedResponse(oldRound);
    const relevance = await resolveTravelTerms(
      database,
      result.segments,
      result.topicId,
    );
    const scoring = scoreTravelRound(
      result.segments,
      relevance.resolved,
      result.topicId,
      travel ? undefined : topicReferences.version,
    );
    const words = scoring.rows.flatMap((row) =>
      row.status === "accepted" && row.entry ? [row.entry.word] : [],
    );
    const count = words.length;
    const insertRound = database
      .prepare(
        `INSERT INTO word_association_rounds
      (id, subject_type, subject_id, request_id, topic_id, elapsed_ms, end_reason, normalization_version, segments_json, words_json, word_count, result_hash, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`,
      )
      .bind(
        result.id,
        subjectType,
        subjectId,
        result.requestId,
        result.topicId,
        Math.round(result.elapsedMs),
        result.endReason,
        result.normalizationVersion,
        JSON.stringify(result.segments),
        JSON.stringify(words),
        count,
        resultHash,
        new Date().toISOString(),
      );
    await database.batch([
      insertRound,
      database
        .prepare(
          `INSERT INTO word_association_travel_scores (round_id, subject_type, subject_id, result_hash, score_json)
        SELECT id, subject_type, subject_id, result_hash, ? FROM word_association_rounds
        WHERE id = ? AND subject_type = ? AND subject_id = ? AND result_hash = ?
        ON CONFLICT(round_id) DO NOTHING`,
        )
        .bind(
          JSON.stringify({
            count,
            words,
            scoring,
            relevanceIncomplete: relevance.incomplete,
          }),
          result.id,
          subjectType,
          subjectId,
          resultHash,
        ),
    ]);
    const saved = await readSavedRound();
    return saved ? savedResponse(saved) : conflict();
  } catch (error) {
    return databaseErrorResponse(error);
  }
}
