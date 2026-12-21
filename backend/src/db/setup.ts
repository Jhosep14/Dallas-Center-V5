import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { LOCAL_ROOT } from "../config/environment";
import { hashPassword } from "../models/auth/password";
import { BOOKS } from "../models/books/books-data";
import { rawDatabase } from "./client";
import { mvcGroupAMeetings } from "./mvc-group-a-meetings";
export function setupDatabase() {
  process.env.DALLAS_LOCAL ??= "1";
  const db = rawDatabase();
  db.exec(
    "CREATE TABLE IF NOT EXISTS schema_migrations(name TEXT PRIMARY KEY,applied_at TEXT NOT NULL)",
  );
  const folder = path.join(
    path.dirname(fileURLToPath(import.meta.url)),
    "migrations",
  );
  for (const name of fs
    .readdirSync(folder)
    .filter((n) => n.endsWith(".sql"))
    .sort()) {
    if (db.prepare("SELECT name FROM schema_migrations WHERE name=?").get(name))
      continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(fs.readFileSync(path.join(folder, name), "utf8"));
      db.prepare("INSERT INTO schema_migrations VALUES(?,?)").run(
        name,
        new Date().toISOString(),
      );
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }
  for (const b of BOOKS)
    db.prepare(
      "INSERT INTO books(id,title,series,type,level,cover_key,pdf_key) VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,series=excluded.series,type=excluded.type,level=excluded.level",
    ).run(
      b.id,
      b.title,
      b.series,
      b.type,
      b.level,
      `/books/${b.id}.webp`,
      `books/${b.id}.pdf`,
    );
  if (db.prepare("SELECT id FROM users WHERE id='local-admin'").get()) return;
  const now = new Date().toISOString(),
    password = "DallasLocal2026!",
    hash = hashPassword(password);
  const fixtures = [
    ["local-admin", "Morgan", "Reyes", "admin", "B2"],
    ["local-teacher", "Alex", "Navarro", "teacher", "B2"],
    ["local-visitor", "Jamie", "Rivera", "visitor", "A2"],
    ["a2-1", "Alina", "Brooks", "student", "A2"],
    ["a2-2", "Nico", "Mendoza", "student", "A2"],
    ["a2-3", "Sofia", "Reed", "student", "A2"],
    ["b2-1", "Maya", "Torres", "student", "B2"],
    ["b2-2", "Lucas", "Chen", "student", "B2"],
    ["b2-3", "Elena", "Rivera", "student", "B2"],
  ];
  db.exec("BEGIN IMMEDIATE");
  try {
    for (const [id, first, last, role, level] of fixtures) {
      const email = id.replace("local-", "") + "@dallas.local";
      db.prepare(
        "INSERT INTO users(id,google_subject,email,role,profile_complete,first_name,last_name,username,username_normalized,date_of_birth,study_duration,learned_where,english_level,skills_json,password_hash,terms_accepted_at,created_at,updated_at,last_login_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      ).run(
        id,
        `local:${id}`,
        email,
        role,
        id === "local-visitor" ? 0 : 1,
        first,
        last,
        id,
        id,
        "2000-01-01",
        "1–2 years",
        "Local migration fixture",
        level,
        '["Speaking"]',
        hash,
        now,
        now,
        now,
        now,
      );
    }
    db.prepare("INSERT INTO class_periods VALUES(?,?,?,?)").run(
      "local-2027-p1",
      "2027 · First period",
      "2027-02-01",
      "2027-07-31",
    );
    for (const [id, name, level, book, price] of [
      ["a2-basic", "A2 Basic", "A2", "voices-a2-student", 120],
      ["b2-intermediate", "B2 Intermediate", "B2", "voices-b2-student", 150],
    ] as const) {
      db.prepare(
        "INSERT INTO classes(id,name,code,level,teacher_id,book_id,period_id,monthly_price) VALUES(?,?,?,?,?,?,?,?)",
      ).run(
        id,
        name,
        `2027-P1-${level}-A`,
        level,
        "local-teacher",
        book,
        "local-2027-p1",
        price,
      );
      for (const { weekday, start, end } of mvcGroupAMeetings) {
        db.prepare("INSERT INTO class_schedule VALUES(?,?,?,?,?)").run(
          weekday === 1 ? `schedule-${id}` : `schedule-${id}-${weekday}`,
          id,
          weekday,
          start,
          end,
        );
      }
      for (let n = 1; n <= 3; n++)
        db.prepare("INSERT INTO enrollments VALUES(?,?,?)").run(
          `${level.toLowerCase()}-${n}`,
          id,
          now,
        );
    }
    db.exec("COMMIT");
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
  if (process.env.DALLAS_DATABASE_PATH) return;
  fs.mkdirSync(LOCAL_ROOT, { recursive: true });
  fs.writeFileSync(
    path.join(LOCAL_ROOT, "demo-accounts.json"),
    JSON.stringify(
      {
        localOnly: true,
        password,
        accounts: fixtures.map(([id, first, last, role]) => ({
          email: id.replace("local-", "") + "@dallas.local",
          name: `${first} ${last}`,
          role,
        })),
      },
      null,
      2,
    ),
  );
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  setupDatabase();
  console.log(
    "Local database initialized. Fictional accounts are in backend/.local/demo-accounts.json. No remote database was accessed.",
  );
}
