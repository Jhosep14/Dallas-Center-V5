import { databaseErrorResponse, getDatabase } from "../db/client";
import { requireDeveloper } from "../models/auth/session";
import { POINTS_PER_COMPLETED_GAME } from "../models/games/shared/points";

type HistoryRow = {
  id: string;
  game_code: string;
  playable_level: string;
  block: number;
  set_id: string;
  score: number;
  max_score: number;
  attempted_at: string;
};

export async function GET(
  _request: Request,
  context: { params: Promise<{ userId: string }> },
) {
  try {
    const developer = await requireDeveloper();
    if (!developer)
      return Response.json(
        { error: "Developer access required." },
        { status: 403 },
      );

    const { userId } = await context.params;
    const database = await getDatabase();
    const user = await database
      .prepare("SELECT id FROM users WHERE id = ?")
      .bind(userId)
      .first<{ id: string }>();
    if (!user)
      return Response.json({ error: "User not found." }, { status: 404 });

    const [historyResult, totalResult] = await Promise.all([
      database
        .prepare(
          `SELECT id, game_code, playable_level, block, set_id, score, max_score, attempted_at
        FROM game_results
        WHERE user_id = ? AND passed = 1
        ORDER BY attempted_at DESC
        LIMIT 100`,
        )
        .bind(userId)
        .all<HistoryRow>(),
      database
        .prepare(
          "SELECT COUNT(*) AS count FROM game_results WHERE user_id = ? AND passed = 1",
        )
        .bind(userId)
        .first<{ count: number }>(),
    ]);

    return Response.json(
      {
        history: historyResult.results.map((item) => ({
          ...item,
          block: Number(item.block),
          score: Number(item.score),
          max_score: Number(item.max_score),
          points: POINTS_PER_COMPLETED_GAME,
        })),
        totalCount: Number(totalResult?.count ?? 0),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return databaseErrorResponse(error);
  }
}
