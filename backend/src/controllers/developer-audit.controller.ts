import { databaseErrorResponse, getDatabase } from "../db/client";
import { requireDeveloper } from "../models/auth/session";

export async function GET() {
  try {
    const developer = await requireDeveloper();
    if (!developer)
      return Response.json(
        { error: "Developer access required." },
        { status: 403 },
      );

    const database = await getDatabase();
    const result = await database
      .prepare(
        `
      SELECT a.id, a.action, a.target_type, a.target_id, a.details_json, a.created_at,
             u.email AS actor_email, u.role AS actor_role
      FROM audit_history a
      LEFT JOIN users u ON u.id = a.actor_user_id
      ORDER BY a.created_at DESC
      LIMIT 100
    `,
      )
      .all();

    return Response.json(
      { audit: result.results },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return databaseErrorResponse(error);
  }
}
