import { createHash, randomInt } from "node:crypto";
import type { ServerExam } from "./exam-content";
import { failTest } from "./session";

type Assignment = { pair_id: string; cycle: number };

export function speakingStudentKey(
  userId: string | null,
  sessionId: string,
): string {
  // Guests use their exam session, so two different students can share a name.
  const identity = userId ? `user:${userId}` : `session:${sessionId}`;
  return createHash("sha256").update(identity).digest("hex");
}

// Unique database keys arbitrate concurrent starts, including across server instances.
// A new cycle can begin only after every pair in the current cycle is allocated.
export async function assignSpeakingPair(
  db: D1Database,
  exam: ServerExam,
  studentKey: string,
  isPreview: boolean,
): Promise<ServerExam> {
  const pairs = exam.speakingPairs;
  if (!pairs?.length) return exam;
  const render = (pairId: string): ServerExam => {
    const pair = pairs.find((item) => item.id === pairId);
    if (!pair)
      failTest(
        409,
        "SPEAKING_PAIR_UNAVAILABLE",
        "Your assigned picture pair is unavailable. Please ask your teacher for help.",
      );
    const selected = {
      ...exam,
      assets: [pair.asset],
      questions: exam.questions.map((question) => ({
        ...question,
        prompt: pair.prompt,
        assetIds: [pair.asset.id],
      })),
    };
    // Attempts contain only the assigned pair; other pairs are never sent to students.
    delete selected.speakingPairs;
    return selected;
  };
  if (isPreview) return render(pairs[randomInt(pairs.length)].id);

  for (let retry = 0; retry < 100; retry += 1) {
    const existing = await db
      .prepare(
        "SELECT pair_id, cycle FROM test_speaking_assignments WHERE exam_id = ? AND student_key = ?",
      )
      .bind(exam.id, studentKey)
      .first<Assignment>();
    if (existing) return render(existing.pair_id);

    const used = await db
      .prepare(
        `SELECT pair_id, cycle FROM test_speaking_assignments
      WHERE exam_id = ? AND cycle = (SELECT COALESCE(MAX(cycle), 0) FROM test_speaking_assignments WHERE exam_id = ?)`,
      )
      .bind(exam.id, exam.id)
      .all<Assignment>();
    let cycle = Number(used.results[0]?.cycle ?? 0);
    let available = pairs.filter(
      (pair) => !used.results.some((row) => row.pair_id === pair.id),
    );
    if (!available.length) {
      cycle += 1;
      available = pairs;
    }
    const pair = available[randomInt(available.length)];
    await db
      .prepare(
        `INSERT INTO test_speaking_assignments (exam_id, student_key, pair_id, cycle, assigned_at)
      VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`,
      )
      .bind(exam.id, studentKey, pair.id, cycle, Date.now())
      .run();
    // Re-read after the insert: another start for this student may have won.
  }
  failTest(
    503,
    "SPEAKING_ASSIGNMENT_BUSY",
    "The speaking task is busy. Please try starting it again.",
  );
}
