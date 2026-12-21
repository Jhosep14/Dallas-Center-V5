import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  cloudflareConnections,
  closeConnections,
  loadImportedEnvironment,
} from "../../backend/src/db/connections";
import { V5_NAMESPACE_MIGRATION } from "../../backend/src/db/constants";
import { mvcGroupAMeetings } from "../../backend/src/db/mvc-group-a-meetings";
import { LOCAL_ROOT, PROJECT_ROOT } from "../../backend/src/config/environment";
import { BOOKS } from "../../backend/src/models/books/books-data";
loadImportedEnvironment();
if (!process.argv.includes("--approved-v5-namespace"))
  throw new Error(
    "This command requires approval of the reviewed V5 namespace plan.",
  );
const folder = path.join(LOCAL_ROOT, "connections"),
  plan = JSON.parse(
    fs.readFileSync(
      path.join(PROJECT_ROOT, "docs/connections/schema-plan.json"),
      "utf8",
    ),
  );
const { env } = await cloudflareConnections(),
  db = env.DB;
function splitSql(text: string) {
  const result: string[] = [];
  let current = "",
    quote = "",
    line = false,
    block = false;
  for (let index = 0; index < text.length; index++) {
    const c = text[index],
      next = text[index + 1];
    if (line) {
      if (c === "\n") line = false;
      continue;
    }
    if (block) {
      if (c === "*" && next === "/") {
        block = false;
        index++;
      }
      continue;
    }
    if (quote) {
      current += c;
      if (c === quote) {
        if (next === quote) {
          current += next;
          index++;
        } else quote = "";
      }
      continue;
    }
    if (c === "-" && next === "-") {
      line = true;
      index++;
      continue;
    }
    if (c === "/" && next === "*") {
      block = true;
      index++;
      continue;
    }
    if (c === "'" || c === '"') {
      quote = c;
      current += c;
      continue;
    }
    if (c === ";") {
      if (current.trim()) result.push(current.trim());
      current = "";
    } else current += c;
  }
  if (current.trim()) result.push(current.trim());
  return result;
}
const snapshot = await db.prepare("SELECT * FROM users ORDER BY id").all<any>();
fs.writeFileSync(
  path.join(folder, "legacy-users-before-v5.json"),
  JSON.stringify(snapshot.results),
  { mode: 0o600 },
);
const originals = await db
  .prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'v5_%' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY name",
  )
  .all<{ name: string }>();
const originalCounts: Record<string, number> = {};
for (const { name } of originals.results) {
  if (!/^\w+$/.test(name)) continue;
  originalCounts[name] = Number(
    (await db.prepare(`SELECT COUNT(*) AS n FROM "${name}"`).first<any>())?.n ||
      0,
  );
}
const ddl = splitSql(
  fs.readFileSync(
    path.join(PROJECT_ROOT, "docs/connections/PROPOSED-V5-SCHEMA.sql"),
    "utf8",
  ),
).filter((sql) => !sql.startsWith("PRAGMA"));
for (const sql of ddl)
  if (
    !/^CREATE\s+(?:UNIQUE\s+)?(?:TABLE|INDEX)\s+(?:IF NOT EXISTS\s+)?["`]?v5_/i.test(
      sql,
    )
  )
    throw new Error(
      "DDL guard rejected a statement outside the approved V5 namespace.",
    );
await db.batch(
  ddl.map((sql) =>
    db.prepare(
      sql.replace(
        /^(CREATE(?: UNIQUE)? (?:TABLE|INDEX))\s+(?!IF NOT EXISTS)/,
        "$1 IF NOT EXISTS ",
      ),
    ),
  ),
);
const tableNames: string[] = plan.tables.filter(
    (name: string) => name !== "v5_schema_migrations",
  ),
  originalNames = new Set(originals.results.map((table) => table.name));
const metadata = new Map<string, { columns: string[]; parents: string[] }>();
for (const table of tableNames) {
  const columns = await db.prepare(`PRAGMA table_info("${table}")`).all<any>(),
    parents = await db
      .prepare(`PRAGMA foreign_key_list("${table}")`)
      .all<any>();
  metadata.set(table, {
    columns: columns.results.map((c) => c.name),
    parents: [...new Set<string>(parents.results.map((p) => p.table))],
  });
}
const pending = tableNames.filter(
    (table) => originalNames.has(table.slice(3)) && table !== "v5_sessions",
  ),
  ordered: string[] = [];
while (pending.length) {
  const index = pending.findIndex((table) =>
    metadata.get(table)!.parents.every((parent) => !pending.includes(parent)),
  );
  if (index < 0) throw new Error("V5 import dependencies need review.");
  ordered.push(pending.splice(index, 1)[0]);
}
const statements: D1PreparedStatement[] = [];
for (const target of ordered) {
  const source = target.slice(3),
    originalColumns = await db
      .prepare(`PRAGMA table_info("${source}")`)
      .all<any>();
  const common = metadata
    .get(target)!
    .columns.filter((column) =>
      originalColumns.results.some((item) => item.name === column),
    );
  const columns = common.map((column) => `"${column}"`),
    select = common.map((column) =>
      column === "role" && source === "users"
        ? "CASE WHEN role='developer' THEN 'admin' WHEN role='student' THEN 'visitor' ELSE role END"
        : column === "avatar_url" && source === "users"
          ? "NULL"
          : `"${column}"`,
    );
  if (source === "usage_events") {
    columns.push("legacy_history");
    select.push("1");
  }
  statements.push(
    db.prepare(
      `INSERT OR IGNORE INTO "${target}"(${columns.join(",")}) SELECT ${select.join(",")} FROM "${source}"`,
    ),
  );
}
await db.batch(statements);
const now = new Date().toISOString(),
  seed: D1PreparedStatement[] = [];
for (const book of BOOKS)
  seed.push(
    db
      .prepare(
        "INSERT OR IGNORE INTO v5_books(id,title,series,type,level,cover_key,pdf_key) VALUES(?,?,?,?,?,?,?)",
      )
      .bind(
        book.id,
        book.title,
        book.series,
        book.type,
        book.level,
        `/books/${book.id}.webp`,
        `books/${book.id}.pdf`,
      ),
  );
const seedUsers = [
  ["v5-fixture-teacher", "Alex", "Navarro", "teacher", "B2"],
  ["v5-fixture-a2-1", "Alina", "Brooks", "student", "A2"],
  ["v5-fixture-a2-2", "Nico", "Mendoza", "student", "A2"],
  ["v5-fixture-a2-3", "Sofia", "Reed", "student", "A2"],
  ["v5-fixture-b2-1", "Maya", "Torres", "student", "B2"],
  ["v5-fixture-b2-2", "Lucas", "Chen", "student", "B2"],
  ["v5-fixture-b2-3", "Elena", "Rivera", "student", "B2"],
];
for (const [id, first, last, role, level] of seedUsers)
  seed.push(
    db
      .prepare(
        "INSERT OR IGNORE INTO v5_users(id,google_subject,email,role,first_name,last_name,english_level,profile_complete,password_hash,created_at,updated_at,last_login_at) VALUES(?,?,?,?,?,?,?,1,NULL,?,?,?)",
      )
      .bind(
        id,
        `fixture:${id}`,
        `${id}@dallas.invalid`,
        role,
        first,
        last,
        level,
        now,
        now,
        now,
      ),
  );
seed.push(
  db
    .prepare("INSERT OR IGNORE INTO v5_class_periods VALUES(?,?,?,?)")
    .bind("v5-2027-p1", "2027 · First period", "2027-02-01", "2027-07-31"),
);
for (const [id, name, level, book, price] of [
  ["a2-basic", "A2 Basic", "A2", "voices-a2-student", 120],
  ["b2-intermediate", "B2 Intermediate", "B2", "voices-b2-student", 150],
] as const) {
  seed.push(
    db
      .prepare(
        "INSERT OR IGNORE INTO v5_classes(id,name,code,level,teacher_id,book_id,period_id,monthly_price) VALUES(?,?,?,?,?,?,?,?)",
      )
      .bind(
        id,
        name,
        `2027-P1-${level}-A`,
        level,
        "v5-fixture-teacher",
        book,
        "v5-2027-p1",
        price,
      ),
  );
  for (const { weekday, start, end } of mvcGroupAMeetings) {
    seed.push(
      db
        .prepare("INSERT OR IGNORE INTO v5_class_schedule VALUES(?,?,?,?,?)")
        .bind(
          weekday === 1 ? `v5-schedule-${id}` : `v5-schedule-${id}-${weekday}`,
          id,
          weekday,
          start,
          end,
        ),
    );
  }
  for (let n = 1; n <= 3; n++)
    seed.push(
      db
        .prepare("INSERT OR IGNORE INTO v5_enrollments VALUES(?,?,?)")
        .bind(`v5-fixture-${level.toLowerCase()}-${n}`, id, now),
    );
}
await db.batch(seed);
const foreignKeys = await db.prepare("PRAGMA foreign_key_check").all<any>();
if (foreignKeys.results.length)
  throw new Error(
    "Foreign-key validation did not pass; live mode remains disabled.",
  );
const current = await db.prepare("SELECT * FROM users ORDER BY id").all<any>();
const ids = new Set(current.results.map((user) => user.id));
if (snapshot.results.some((user) => !ids.has(user.id)))
  throw new Error("Original user identity verification failed.");
const count = await db
  .prepare(
    "SELECT COUNT(*) AS n FROM v5_users WHERE id IN (SELECT id FROM users)",
  )
  .first<any>();
if (Number(count?.n) !== snapshot.results.length)
  throw new Error("Not all existing user identities were copied.");
const copyCounts: Record<string, { source: number; v5: number }> = {};
for (const target of ordered) {
  const source = target.slice(3),
    copied = Number(
      (await db.prepare(`SELECT COUNT(*) AS n FROM "${target}"`).first<any>())
        ?.n || 0,
    );
  if (copied < originalCounts[source])
    throw new Error(
      "A history table did not fully copy; live mode remains disabled.",
    );
  copyCounts[source] = { source: originalCounts[source], v5: copied };
}
await db
  .prepare("INSERT OR REPLACE INTO v5_schema_migrations VALUES(?,?)")
  .bind(V5_NAMESPACE_MIGRATION, now)
  .run();
const report = {
  appliedAt: now,
  approvedByUser: true,
  namespace: "v5_",
  originalUsers: snapshot.results.length,
  originalUsersRetained: current.results.length,
  existingIdentitiesCopied: Number(count?.n),
  originalUsersFingerprintBefore: crypto
    .createHash("sha256")
    .update(JSON.stringify(snapshot.results))
    .digest("hex"),
  originalUsersFingerprintAfter: crypto
    .createHash("sha256")
    .update(JSON.stringify(current.results))
    .digest("hex"),
  originalTablesWritten: 0,
  newTableCount: plan.tables.length,
  newIndexCount: plan.indexCount,
  copyCounts,
  foreignKeyErrors: 0,
  seededFixtureAccountsHavePasswords: false,
};
fs.writeFileSync(
  path.join(folder, "live-v5-migration.json"),
  JSON.stringify(report, null, 2),
  { mode: 0o600 },
);
console.log(
  JSON.stringify({
    namespace: report.namespace,
    existingIdentitiesCopied: report.existingIdentitiesCopied,
    originalUsersRetained: report.originalUsersRetained,
    originalTablesWritten: 0,
    historyTablesCopied: ordered.length,
    foreignKeyErrors: 0,
  }),
);
await closeConnections();
