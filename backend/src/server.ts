import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
const envFile = path.join(root, ".env");
if (fs.existsSync(envFile)) process.loadEnvFile(envFile);
const { liveDatabase, liveDataEnabled } = await import("./db/live");
const live = liveDataEnabled();
if (!live) {
  process.env.DALLAS_LOCAL = "1";
  const { setupDatabase } = await import("./db/setup");
  setupDatabase();
} else {
  const { V5_NAMESPACE_MIGRATION } = await import("./db/constants");
  const marker = await (
    await liveDatabase()
  )
    .prepare("SELECT name FROM schema_migrations WHERE name=?")
    .bind(V5_NAMESPACE_MIGRATION)
    .first();
  if (!marker)
    throw new Error(
      "The approved V5 migration is missing from the live database.",
    );
}
const { app } = await import("./app");
app.listen(4100, "127.0.0.1", () =>
  console.log(
    `Dallas V5 backend at http://127.0.0.1:4100 uses ${live ? "the live V5 D1 namespace" : "local fixtures"}`,
  ),
);
