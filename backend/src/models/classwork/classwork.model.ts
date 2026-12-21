import { randomUUID } from "node:crypto";
import { one, readBatch, rows, run } from "../../db/queries";
import { classScope } from "../classes/classes.model";
import { text } from "../users.model";
function httpUrl(value: unknown, optional = false) {
  if (optional && !value) return null;
  const s = text(value, "URL", 2048);
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    throw new Error("Enter a valid HTTP or HTTPS URL.");
  }
  if (!["https:", "http:"].includes(u.protocol) || u.username || u.password)
    throw new Error("Enter a valid HTTP or HTTPS URL.");
  return u.href;
}
export async function panel(classId: string) {
  const { session, group } = await classScope(classId);
  const [units, items, replies, submissions] = await readBatch([
    ["SELECT * FROM class_units WHERE class_id=? ORDER BY created_at", classId],
    [
      "SELECT i.* FROM class_items i JOIN class_units u ON u.id=i.unit_id WHERE u.class_id=? ORDER BY i.created_at",
      classId,
    ],
    [
      "SELECT r.*,u.first_name,u.last_name FROM class_replies r JOIN users u ON u.id=r.user_id JOIN class_items i ON i.id=r.item_id JOIN class_units cu ON cu.id=i.unit_id WHERE cu.class_id=? ORDER BY r.created_at",
      classId,
    ],
    [
      `SELECT s.id,s.item_id,s.user_id,s.url,s.file_name,s.file_type,s.submitted_at,u.first_name,u.last_name FROM class_submissions s JOIN users u ON u.id=s.user_id JOIN class_items i ON i.id=s.item_id JOIN class_units cu ON cu.id=i.unit_id WHERE cu.class_id=? AND (?<>'student' OR s.user_id=?)`,
      classId,
      session.role,
      session.id,
    ],
  ]);
  return {
    group,
    units: units.map((u) => ({
      ...u,
      items: items
        .filter((i) => i.unit_id === u.id)
        .map((i) => ({
          ...i,
          replies: replies.filter((r) => r.item_id === i.id),
          submissions: submissions.filter((s) => s.item_id === i.id),
        })),
    })),
    canPublish: ["teacher", "admin"].includes(session.role),
  };
}
export async function saveWork(input: any) {
  const { session } = await classScope(input.classId, true);
  const now = new Date().toISOString(),
    id = input.id || randomUUID();
  if (input.fileKey) {
    const upload = await one<any>(
      "SELECT * FROM file_uploads WHERE file_key=? AND user_id=? AND class_id=?",
      input.fileKey,
      session.id,
      input.classId,
    );
    if (!upload)
      throw new Error("This upload does not belong to your account and class.");
    input.fileName = upload.file_name;
    input.fileType = upload.file_type;
  }
  if (input.kind === "unit") {
    await run(
      "INSERT INTO class_units VALUES(?,?,?,?,?)",
      id,
      input.classId,
      text(input.title, "unit title", 120),
      session.id,
      now,
    );
    return { id };
  }
  if (
    !(await one(
      "SELECT id FROM class_units WHERE id=? AND class_id=?",
      input.unitId,
      input.classId,
    ))
  )
    throw new Error("Choose a unit in this class.");
  if (!["post", "material", "link", "video"].includes(input.kind))
    throw new Error("Choose an item type.");
  if (input.kind === "material" && !input.fileKey)
    throw new Error("Choose a file.");
  await run(
    "INSERT INTO class_items(id,unit_id,kind,title,message,url,file_key,file_name,file_type,created_by,created_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)",
    id,
    input.unitId,
    input.kind,
    text(input.title, "title", 120),
    input.message ? text(input.message, "message", 4000) : "",
    input.kind === "link" || input.kind === "video" ? httpUrl(input.url) : null,
    input.fileKey || null,
    input.fileName || null,
    input.fileType || null,
    session.id,
    now,
  );
  return { id };
}
export async function editWork(input: any) {
  await classScope(input.classId, true);
  const table = input.kind === "unit" ? "class_units" : "class_items";
  const item = await one(
    `SELECT t.id FROM ${table} t ${table === "class_items" ? "JOIN class_units u ON u.id=t.unit_id" : ""} WHERE t.id=? AND ${table === "class_items" ? "u" : "t"}.class_id=?`,
    input.id,
    input.classId,
  );
  if (!item) throw new Error("Item not found in this class.");
  if (input.remove) await run(`DELETE FROM ${table} WHERE id=?`, input.id);
  else
    await run(
      `UPDATE ${table} SET title=? WHERE id=?`,
      text(input.title, "title", 120),
      input.id,
    );
  return { saved: true };
}
export async function studentPost(input: any) {
  const { session } = await classScope(input.classId);
  if (session.role !== "student")
    throw new Error("Only enrolled students submit work.");
  if (
    !(await one(
      "SELECT i.id FROM class_items i JOIN class_units u ON u.id=i.unit_id WHERE i.id=? AND u.class_id=? AND i.kind='post'",
      input.itemId,
      input.classId,
    ))
  )
    throw new Error("Choose a post in your class.");
  if (input.fileKey) {
    const upload = await one<any>(
      "SELECT * FROM file_uploads WHERE file_key=? AND user_id=? AND class_id=?",
      input.fileKey,
      session.id,
      input.classId,
    );
    if (!upload)
      throw new Error("This upload does not belong to your account and class.");
    input.fileName = upload.file_name;
    input.fileType = upload.file_type;
  }
  const id = randomUUID(),
    now = new Date().toISOString();
  if (input.kind === "reply") {
    await run(
      "INSERT INTO class_replies VALUES(?,?,?,?,?)",
      id,
      input.itemId,
      session.id,
      text(input.message, "reply", 2000),
      now,
    );
  } else {
    if (!input.url && !input.fileKey) throw new Error("Add a link or a file.");
    const previous = await one<any>(
      "SELECT * FROM class_submissions WHERE item_id=? AND user_id=?",
      input.itemId,
      session.id,
    );
    await run(
      "INSERT INTO class_submissions VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(item_id,user_id) DO UPDATE SET url=excluded.url,file_key=excluded.file_key,file_name=excluded.file_name,file_type=excluded.file_type,submitted_at=excluded.submitted_at",
      previous?.id || id,
      input.itemId,
      session.id,
      httpUrl(input.url, true) || previous?.url || null,
      input.fileKey || previous?.file_key || null,
      input.fileName || previous?.file_name || null,
      input.fileType || previous?.file_type || null,
      now,
    );
  }
  return { saved: true };
}
