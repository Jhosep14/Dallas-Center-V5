import { rows, run } from "../db/queries";
import { requireAccount } from "./auth/session";
import * as Users from "./users.model";
export async function learning() {
  const s = await requireAccount("admin", "teacher");
  const results = await rows<any>(
    `SELECT r.* FROM (SELECT * FROM game_results ORDER BY attempted_at DESC LIMIT 1000) r
       LEFT JOIN enrollments e ON e.user_id=r.user_id LEFT JOIN classes c ON c.id=e.class_id
       WHERE ?='admin' OR c.teacher_id=? ORDER BY r.attempted_at DESC`,
    s.role,
    s.id,
  );
  return { results };
}
export async function learnerLevel(p: any) {
  const s = await requireAccount("teacher", "admin");
  const visible = (await Users.listUsers()).some((u) => u.id === p.userId);
  if (
    !visible ||
    !["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+"].includes(p.level)
  )
    throw new Error("Choose a learner and valid level you manage.");
  await run("UPDATE users SET english_level=? WHERE id=?", p.level, p.userId);
  return { saved: true };
}
