import fs from "node:fs";
import path from "node:path";
import { PROJECT_ROOT } from "../config/environment";
import { cloudflareConnections } from "./connections";

const plan = JSON.parse(
  fs.readFileSync(
    path.join(PROJECT_ROOT, "docs/connections/schema-plan.json"),
    "utf8",
  ),
) as { tables: string[] };
const allowedTables = new Set(plan.tables);
const logicalNames = new Set(
  plan.tables.map((name) => name.replace(/^v5_/, "")),
);
/** Rewrite logical table names without touching SQL string values. */
export function v5Sql(sql: string) {
  const rewritten = sql
    .split(/('(?:''|[^'])*')/g)
    .map((part, index) =>
      index % 2
        ? part
        : part.replace(/\b[A-Za-z_][A-Za-z_0-9]*\b/g, (name) =>
            logicalNames.has(name) ? `v5_${name}` : name,
          ),
    )
    .join("");
  const code = rewritten
    .replace(/'(?:''|[^'])*'/g, "''")
    .replace(/--[^\n]*/g, " ")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .trim()
    .replace(/;$/, "");
  if (code.includes(";"))
    throw new Error("Live app queries must contain one SQL statement.");
  if (/^SELECT\b/i.test(code)) return rewritten;

  const write =
    /^(?:INSERT(?:\s+OR\s+\w+)?\s+INTO|REPLACE\s+INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+(?:"(\w+)"|(\w+))(?=\s|\(|$)/i.exec(
      code,
    );
  const table = write?.[1] ?? write?.[2];
  if (!table || !allowedTables.has(table))
    throw new Error(
      "Live app writes are restricted to the approved V5 tables.",
    );
  return rewritten;
}
export function liveDataEnabled() {
  return (
    process.env.DALLAS_DATA_MODE === "live" && !process.env.DALLAS_DATABASE_PATH
  );
}
let database: Promise<D1Database> | undefined;
export async function liveDatabase() {
  return (database ??= (async () => {
    const { env } = await cloudflareConnections();
    const bound = env.DB;
    return {
      prepare: (sql: string) => bound.prepare(v5Sql(sql)),
      batch: (statements: D1PreparedStatement[]) => bound.batch(statements),
      exec: (sql: string) => bound.exec(v5Sql(sql)),
    } as D1Database;
  })());
}
export async function liveBinding<T>(name: string): Promise<T | null> {
  if (!liveDataEnabled()) return null;
  const platform = await cloudflareConnections();
  return (platform.env as unknown as Record<string, T>)[name] ?? null;
}
