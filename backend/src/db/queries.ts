import { getDatabase } from "./client";
export async function rows<T = Record<string, unknown>>(
  sql: string,
  ...args: unknown[]
): Promise<T[]> {
  return (
    await (
      await getDatabase()
    )
      .prepare(sql)
      .bind(...args)
      .all<T>()
  ).results;
}
export async function one<T = Record<string, unknown>>(
  sql: string,
  ...args: unknown[]
): Promise<T | null> {
  return (await getDatabase())
    .prepare(sql)
    .bind(...args)
    .first<T>();
}
export async function run(sql: string, ...args: unknown[]) {
  return (await getDatabase())
    .prepare(sql)
    .bind(...args)
    .run();
}
export async function batch(queries: Array<[string, ...unknown[]]>) {
  const db = await getDatabase();
  return db.batch(
    queries.map(([sql, ...args]) => db.prepare(sql).bind(...args)),
  );
}

/** One D1 round trip for related SELECTs, preserving statement order. */
export async function readBatch(queries: Array<[string, ...unknown[]]>) {
  const results = await batch(queries);
  return results.map((result) => result.results as Record<string, any>[]);
}
