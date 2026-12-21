import fs from "node:fs";
import path from "node:path";
import {
  cloudflareConnections,
  postgresConnection,
  supabaseConnection,
  closeConnections,
  loadImportedEnvironment,
} from "../../backend/src/db/connections";
import { LOCAL_ROOT } from "../../backend/src/config/environment";
loadImportedEnvironment();
const report: any = {
  inspectedAt: new Date().toISOString(),
  mutationsExecuted: false,
};
const results = await Promise.allSettled([
  (async () => {
    const platform = await cloudflareConnections();
    const tables = await platform.env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
    ).all<any>();
    const columns = await platform.env.DB.prepare(
      "PRAGMA table_info(users)",
    ).all<any>();
    const counts = await platform.env.DB.prepare(
      "SELECT COUNT(*) AS users FROM users",
    ).first<any>();
    report.cloudflare = {
      connected: true,
      tables: tables.results.map((t) => t.name),
      userColumns: columns.results.map((c) => c.name),
      userCount: counts?.users,
      bindings: Object.keys(platform.env),
    };
    for (const name of ["GAME_CONTENT", "PROTECTED_CONTENT"] as const) {
      const list = await platform.env[name].list({ limit: 1 });
      report.cloudflare[name] = {
        connected: true,
        containsObjects: list.objects.length > 0,
      };
    }
    return "Cloudflare D1/R2";
  })(),
  (async () => {
    const pool = postgresConnection();
    const { rows: tables } = await pool.query(
      "SELECT table_schema,table_name FROM information_schema.tables WHERE table_schema NOT IN ('pg_catalog','information_schema') AND table_type='BASE TABLE' ORDER BY table_schema,table_name",
    );
    const { rows: columns } = await pool.query(
      "SELECT table_name,column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('users','classes','book_info','class_units') ORDER BY table_name,ordinal_position",
    );
    report.postgres = { connected: true, tables, columns };
    return "MVC PostgreSQL";
  })(),
  (async () => {
    const { data, error } = await supabaseConnection().storage.listBuckets();
    if (error) throw new Error("Storage connection rejected.");
    report.supabase = {
      connected: true,
      buckets: data?.map((b) => b.id) || [],
    };
    return "MVC Supabase Storage";
  })(),
]);
for (let index = 0; index < results.length; index++) {
  const item = results[index];
  if (item.status === "rejected") {
    report[["cloudflare", "postgres", "supabase"][index]] = {
      connected: false,
      errorCode: (item.reason as any)?.code || "CONNECTION_FAILED",
    };
  }
}
fs.writeFileSync(
  path.join(LOCAL_ROOT, "connections/schema-inspection.json"),
  JSON.stringify(report, null, 2),
  { mode: 0o600 },
);
console.log(
  JSON.stringify({
    services: Object.fromEntries(
      ["cloudflare", "postgres", "supabase"].map((name) => [
        name,
        {
          connected: Boolean(report[name]?.connected),
          errorCode: report[name]?.errorCode,
        },
      ]),
    ),
    mutationsExecuted: false,
  }),
);
await closeConnections();
