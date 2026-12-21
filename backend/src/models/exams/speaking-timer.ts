import {
  type AttemptRow,
  attemptExam,
  finalizeExpired,
  serializeAttempt,
} from "./attempts";
import { isSpeakingExam } from "./exams";
import { failTest } from "./session";

export async function startSpeakingTimer(db: D1Database, attemptId: string) {
  const initial = await db
    .prepare("SELECT * FROM test_attempts WHERE id = ?")
    .bind(attemptId)
    .first<AttemptRow>();
  if (!initial)
    failTest(404, "ATTEMPT_NOT_FOUND", "This attempt was not found.");
  const exam = attemptExam(initial);
  if (!exam || !isSpeakingExam(exam))
    failTest(400, "NOT_SPEAKING", "This timer is only available for Speaking.");
  const row = await finalizeExpired(db, initial);
  if (row.status !== "in-progress")
    failTest(409, "SPEAKING_FINISHED", "This speaking round has finished.");
  const now = Date.now();
  await db
    .prepare(
      `UPDATE test_attempts SET speaking_started_at = ?, deadline_at = ?, updated_at = ?
    WHERE id = ? AND status = 'in-progress' AND speaking_started_at IS NULL`,
    )
    .bind(now, now + 60_000, now, attemptId)
    .run();
  const updated = await db
    .prepare("SELECT * FROM test_attempts WHERE id = ?")
    .bind(attemptId)
    .first<AttemptRow>();
  if (!updated)
    failTest(404, "ATTEMPT_NOT_FOUND", "This attempt was not found.");
  return {
    speakingTimer: serializeAttempt(updated).speakingTimer!,
    serverTime: Date.now(),
  };
}
