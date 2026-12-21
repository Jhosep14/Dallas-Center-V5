import { getDatabase } from "../db/client";

export async function recordAudit(
  actorUserId: string | null,
  action: string,
  targetType: string,
  targetId: string,
  details: Record<string, unknown> = {},
) {
  try {
    const database = await getDatabase();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();
    await database
      .prepare(
        "INSERT INTO audit_history (id, actor_user_id, action, target_type, target_id, details_json, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(
        id,
        actorUserId,
        action,
        targetType,
        targetId,
        JSON.stringify(details),
        now,
      )
      .run();
    return id;
  } catch (error) {
    console.error("Failed to record audit log:", error);
    return null;
  }
}
