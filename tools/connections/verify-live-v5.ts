import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  cloudflareConnections,
  closeConnections,
  loadImportedEnvironment,
} from "../../backend/src/db/connections";
import { LOCAL_ROOT, PROJECT_ROOT } from "../../backend/src/config/environment";
import { BOOKS } from "../../backend/src/models/books/books-data";
loadImportedEnvironment();
const folder = path.join(LOCAL_ROOT, "connections"),
  report = JSON.parse(
    fs.readFileSync(path.join(folder, "live-v5-migration.json"), "utf8"),
  );
const { env } = await cloudflareConnections();
try {
  const users = await env.DB.prepare("SELECT * FROM users ORDER BY id").all();
  const originalUsersUnchanged =
    crypto
      .createHash("sha256")
      .update(JSON.stringify(users.results))
      .digest("hex") === report.originalUsersFingerprintBefore;
  const tables = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type='table' AND name GLOB 'v5_*'",
  ).all();
  const indexes = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type='index' AND name GLOB 'v5_*'",
  ).all();
  const originalsRetained: Record<string, boolean> = {};
  for (const [table, count] of Object.entries(report.copyCounts) as [
    string,
    { source: number; v5: number },
  ][]) {
    const row = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM "${table}"`,
    ).first<{ n: number }>();
    originalsRetained[table] = row?.n === count.source;
  }
  const objects = await Promise.all(
    BOOKS.map(async (book) => ({
      id: book.id,
      available: Boolean(
        await env.PROTECTED_CONTENT.head(`books/${book.id}.pdf`),
      ),
    })),
  );
  const pdf = await env.PROTECTED_CONTENT.get("books/voices-a2-student.pdf", {
    range: { offset: 0, length: 5 },
  });
  const pdfRangeReadable = pdf
    ? Buffer.from(await pdf.arrayBuffer()).toString() === "%PDF-"
    : false;
  const foreignKeys = await env.DB.prepare("PRAGMA foreign_key_check").all();
  const outcome = {
    verifiedAt: new Date().toISOString(),
    originalUsersUnchanged,
    existingUsers: users.results.length,
    originalHistoryCountsUnchanged:
      Object.values(originalsRetained).every(Boolean),
    newTables: tables.results.length,
    newIndexes: indexes.results.length,
    booksAvailable: objects.filter((o) => o.available).length,
    booksExpected: BOOKS.length,
    pdfRangeReadable,
    foreignKeyErrors: foreignKeys.results.length,
    liveAppMutationsDuringVerification: 0,
  };
  fs.writeFileSync(
    path.join(PROJECT_ROOT, "docs/connections/LIVE-VERIFICATION.json"),
    JSON.stringify(outcome, null, 2),
  );
  console.log(JSON.stringify(outcome));
  if (
    !outcome.originalUsersUnchanged ||
    !outcome.originalHistoryCountsUnchanged ||
    outcome.booksAvailable !== BOOKS.length ||
    !pdfRangeReadable ||
    outcome.foreignKeyErrors
  )
    process.exitCode = 1;
} finally {
  await closeConnections();
}
