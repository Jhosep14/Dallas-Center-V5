import { liveDataEnabled, liveDatabase, liveBinding } from "./live";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";
import { LOCAL_ROOT } from "../config/environment";
let instance: D1Database | undefined;
let sqlite: DatabaseSync | undefined;
const statements = new WeakMap<
  object,
  { sql: string; args: SQLInputValue[] }
>();
export class DatabaseUnavailableError extends Error {}
export function rawDatabase() {
  if (liveDataEnabled())
    throw new DatabaseUnavailableError(
      "The SQLite fixture adapter cannot run in live mode.",
    );
  if (sqlite) return sqlite;
  if (process.env.DALLAS_LOCAL !== "1")
    throw new DatabaseUnavailableError(
      "Local database requires DALLAS_LOCAL=1. No production connection is configured.",
    );
  fs.mkdirSync(LOCAL_ROOT, { recursive: true });
  sqlite = new DatabaseSync(
    process.env.DALLAS_DATABASE_PATH ||
      path.join(LOCAL_ROOT, "dallas-v5.sqlite"),
  );
  sqlite.exec(
    "PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL;",
  );
  return sqlite;
}
export function transaction<T>(work: () => T): T {
  const db = rawDatabase();
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
function statementDetails(statement: object) {
  const detail = statements.get(statement);
  if (!detail) throw new Error("Unknown local statement.");
  return detail;
}
export async function getDatabase(): Promise<D1Database> {
  if (liveDataEnabled()) return liveDatabase();
  if (instance) return instance;
  const db = rawDatabase();
  const statement = (
    sql: string,
    args: SQLInputValue[] = [],
  ): D1PreparedStatement => {
    const result = {
      bind: (...values: SQLInputValue[]) => statement(sql, values),
      async first<T>(column?: string) {
        const row = db.prepare(sql).get(...args);
        return (row ? (column ? row[column] : row) : null) as T | null;
      },
      async all<T>() {
        return {
          success: true,
          results: db.prepare(sql).all(...args),
          meta: {},
        } as unknown as D1Result<T>;
      },
      async run<T>() {
        const r = db.prepare(sql).run(...args);
        return {
          success: true,
          results: [],
          meta: {
            changes: Number(r.changes),
            last_row_id: Number(r.lastInsertRowid),
          },
        } as unknown as D1Result<T>;
      },
      async raw() {
        return db
          .prepare(sql)
          .all(...args)
          .map(Object.values);
      },
    } as unknown as D1PreparedStatement;
    statements.set(result, { sql, args });
    return result;
  };
  instance = {
    prepare: (sql: string) => statement(sql),
    async batch(statements: D1PreparedStatement[]) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const results = [];
        for (const s of statements) {
          const stored = statementDetails(s);
          const statement = db.prepare(stored.sql);
          if (/^\s*SELECT\b/i.test(stored.sql)) {
            results.push({
              success: true,
              results: statement.all(...stored.args),
              meta: {},
            });
            continue;
          }
          const r = statement.run(...stored.args);
          results.push({
            success: true,
            results: [],
            meta: {
              changes: Number(r.changes),
              last_row_id: Number(r.lastInsertRowid),
            },
          });
        }
        db.exec("COMMIT");
        return results;
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
    async exec(sql: string) {
      db.exec(sql);
      return { count: 1, duration: 0 };
    },
  } as unknown as D1Database;
  return instance;
}
export async function runtimeBinding<T>(name: string): Promise<T | null> {
  return liveBinding<T>(name);
}
export async function runtimeSecret(name: string) {
  return process.env[name] || null;
}
export function databaseErrorResponse(error: unknown) {
  console.error(error);
  return Response.json(
    {
      error:
        error instanceof Error
          ? error.message
          : "The database operation failed.",
    },
    { status: 500 },
  );
}
