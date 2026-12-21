import { randomUUID } from "node:crypto";
import { batch, one, readBatch, rows, run } from "../../db/queries";
import { requireAccount } from "../auth/session";
import { text } from "../users.model";
const classDetails = `SELECT c.*, u.first_name||' '||u.last_name AS teacher,
  b.title AS book_title,p.label AS period,p.start_date,p.end_date
  FROM classes c JOIN users u ON u.id=c.teacher_id
  JOIN books b ON b.id=c.book_id JOIN class_periods p ON p.id=c.period_id`;

export async function courses(input: any = {}) {
  const [groups, meetings] = await readBatch([
    [
      `${classDetails} WHERE (?='' OR c.level=?)
      AND (?='' OR lower(c.name||' '||u.first_name||' '||u.last_name||' '||c.code) LIKE ?)
      ORDER BY c.level,c.name`,
      input.level || "",
      input.level || "",
      input.search || "",
      `%${(input.search || "").toLowerCase()}%`,
    ],
    ["SELECT * FROM class_schedule ORDER BY weekday,start_time"],
  ]);
  return groups.map((g) => ({
    ...g,
    schedule: meetings.filter((meeting) => meeting.class_id === g.id),
  }));
}
export async function classScope(classId: string, write = false) {
  const s = await requireAccount("student", "teacher", "admin");
  const c = await one<any>("SELECT * FROM classes WHERE id=?", classId);
  if (!c) throw Object.assign(new Error("Class not found."), { status: 404 });
  const own =
    s.role === "admin" ||
    (s.role === "teacher" && c.teacher_id === s.id) ||
    (!write && s.role === "student" && s.classId === classId);
  if (!own)
    throw Object.assign(
      new Error("This class is not assigned to your account."),
      { status: 403 },
    );
  return { session: s, group: c };
}
export async function classroom(cardsOnly = false) {
  const s = await requireAccount("student", "teacher", "admin");
  const visible =
    s.role === "admin"
      ? "1"
      : s.role === "teacher"
        ? "c.teacher_id=?"
        : "c.id=?";
  const args =
    s.role === "admin" ? [] : [s.role === "teacher" ? s.id : s.classId];
  const latest = `SELECT c.id, c.name, c.level, p.label AS period,
      i.title AS activity_title, unit.title AS unit_title
    FROM classes c JOIN class_periods p ON p.id=c.period_id
    LEFT JOIN class_items i ON i.id=(
      SELECT item.id FROM class_items item JOIN class_units cu ON cu.id=item.unit_id
      WHERE cu.class_id=c.id ORDER BY item.created_at DESC LIMIT 1)
    LEFT JOIN class_units unit ON unit.id=i.unit_id
    WHERE ${visible} ORDER BY c.level,c.name`;
  const activity = (row: Record<string, any>) =>
    row.activity_title == null
      ? null
      : { title: row.activity_title, unit: row.unit_title };

  // The Classroom grid never needs the dashboard's rosters or timetables.
  if (cardsOnly) {
    const cards = await rows(latest, ...args);
    return cards.map((card) => ({
      id: card.id,
      name: card.name,
      level: card.level,
      period: card.period,
      latest: activity(card),
    }));
  }
  const [groups, meetings, activities, students = []] = await readBatch([
    [`${classDetails} WHERE ${visible} ORDER BY c.level,c.name`, ...args],
    [
      `SELECT m.* FROM class_schedule m JOIN classes c ON c.id=m.class_id
      WHERE ${visible} ORDER BY m.weekday,m.start_time`,
      ...args,
    ],
    [latest, ...args],
    ...(s.role === "student"
      ? []
      : [
          [
            `SELECT e.class_id,u.id,u.first_name,u.last_name,u.email FROM users u
       JOIN enrollments e ON e.user_id=u.id JOIN classes c ON c.id=e.class_id
       WHERE ${visible} ORDER BY u.last_name`,
            ...args,
          ] as [string, ...unknown[]],
        ]),
  ]);
  return groups.map((group) => ({
    ...group,
    schedule: meetings.filter((meeting) => meeting.class_id === group.id),
    students: students
      .filter((student) => student.class_id === group.id)
      .map(({ class_id, ...student }) => student),
    latest: activity(activities.find((a) => a.id === group.id) ?? {}),
  }));
}
export async function saveClass(input: any) {
  await requireAccount("admin");
  const name = text(input.name, "group name", 120),
    code = text(input.code, "group identifier", 80);
  if (!["A1", "A2", "B1", "B2", "C1", "C2"].includes(input.level))
    throw new Error("Choose a course level.");
  if (!/^[A-Z]$/.test(input.groupLetter || "A"))
    throw new Error("Choose a group letter A–Z.");
  const price = Number(input.monthlyPrice);
  if (!Number.isFinite(price) || price < 0)
    throw new Error("Enter a valid course price.");
  if (
    !(await one(
      "SELECT id FROM users WHERE id=? AND role='teacher'",
      input.teacherId,
    ))
  )
    throw new Error("Choose a teacher.");
  if (!(await one("SELECT id FROM books WHERE id=?", input.bookId)))
    throw new Error("Choose an existing book.");
  if (!(await one("SELECT id FROM class_periods WHERE id=?", input.periodId)))
    throw new Error("Choose an academic period.");
  const id = input.id || randomUUID();
  await run(
    "INSERT INTO classes(id,name,code,level,group_letter,teacher_id,book_id,period_id,monthly_price) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,code=excluded.code,level=excluded.level,group_letter=excluded.group_letter,teacher_id=excluded.teacher_id,book_id=excluded.book_id,period_id=excluded.period_id,monthly_price=excluded.monthly_price",
    id,
    name,
    code,
    input.level,
    input.groupLetter || "A",
    input.teacherId,
    input.bookId,
    input.periodId,
    price,
  );
  return { id };
}
export async function enroll(input: any) {
  const actor = await requireAccount("admin");
  if (!(await one("SELECT id FROM classes WHERE id=?", input.classId)))
    throw new Error("Choose an existing class.");
  const u = await one<any>(
    "SELECT * FROM users WHERE id=? AND role IN ('visitor','student')",
    input.userId,
  );
  if (!u) throw new Error("Choose a learner account.");
  await batch([
    [
      "INSERT INTO enrollments(user_id,class_id,enrolled_at) VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET class_id=excluded.class_id,enrolled_at=excluded.enrolled_at",
      u.id,
      input.classId,
      new Date().toISOString(),
    ],
    ["UPDATE users SET role='student' WHERE id=?", u.id],
    [
      "INSERT INTO audit_history(id,actor_user_id,action,target_type,target_id,details_json,created_at) VALUES(?,?,?,?,?,?,?)",
      randomUUID(),
      actor.id,
      "class.enrollment",
      "user",
      u.id,
      JSON.stringify({ classId: input.classId }),
      new Date().toISOString(),
    ],
  ]);
  return { saved: true };
}
export async function saveSchedule(input: any) {
  await requireAccount("admin");
  const id = input.id || randomUUID();
  await classScope(input.classId, true);
  if (input.remove) {
    await run(
      "DELETE FROM class_schedule WHERE id=? AND class_id=?",
      id,
      input.classId,
    );
    return { saved: true };
  }
  const existing = await one<any>(
    "SELECT class_id FROM class_schedule WHERE id=?",
    id,
  );
  if (existing && existing.class_id !== input.classId)
    throw new Error("This meeting belongs to another class.");
  const day = Number(input.weekday);
  if (
    !Number.isInteger(day) ||
    day < 1 ||
    day > 7 ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.startTime) ||
    !/^([01]\d|2[0-3]):[0-5]\d$/.test(input.endTime) ||
    input.endTime <= input.startTime
  )
    throw new Error("Choose a day and valid start/end times.");
  if (
    await one(
      "SELECT id FROM class_schedule WHERE class_id=? AND weekday=? AND id<>? AND start_time<? AND end_time>?",
      input.classId,
      day,
      id,
      input.endTime,
      input.startTime,
    )
  )
    throw new Error("This meeting overlaps another meeting for the class.");
  await run(
    "INSERT INTO class_schedule VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET weekday=excluded.weekday,start_time=excluded.start_time,end_time=excluded.end_time",
    id,
    input.classId,
    day,
    input.startTime,
    input.endTime,
  );
  return { id };
}
export async function classReference() {
  await requireAccount("admin");
  const [periods, books, teachers] = await readBatch([
    ["SELECT * FROM class_periods ORDER BY start_date"],
    ["SELECT * FROM books ORDER BY title"],
    ["SELECT id,first_name,last_name,email FROM users WHERE role='teacher'"],
  ]);
  return { periods, books, teachers };
}
