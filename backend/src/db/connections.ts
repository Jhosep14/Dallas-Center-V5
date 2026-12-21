import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { createClient } from "@supabase/supabase-js";
import { getPlatformProxy } from "wrangler";
import { PROJECT_ROOT, LOCAL_ROOT } from "../config/environment";
export type CloudflareConnections = {
  DB: D1Database;
  GAME_CONTENT: R2Bucket;
  PROTECTED_CONTENT: R2Bucket;
  AI: Ai;
  TRAVEL_VECTORS: VectorizeIndex;
};
let platform:
  ReturnType<typeof getPlatformProxy<CloudflareConnections>> | undefined;
let postgres: Pool | undefined;
let storage: ReturnType<typeof createClient> | undefined;
export function cloudflareConnections() {
  const configPath = path.join(
    LOCAL_ROOT,
    "connections/cloudflare.wrangler.json",
  );
  if (!fs.existsSync(configPath))
    throw new Error("Imported Cloudflare connection configuration is missing.");
  return (platform ??= getPlatformProxy<CloudflareConnections>({
    configPath,
    persist: { path: path.join(LOCAL_ROOT, "connections/proxy-state") },
    remoteBindings: true,
    envFiles: [],
  }));
}
export function postgresConnection() {
  return (postgres ??= new Pool({
    host: process.env.MVC_PGHOST || process.env.PGHOST,
    port: Number(process.env.MVC_PGPORT || process.env.PGPORT || 5432),
    database: process.env.MVC_PGDATABASE || process.env.PGDATABASE,
    user: process.env.MVC_PGUSER || process.env.PGUSER,
    password: process.env.MVC_PGPASSWORD || process.env.PGPASSWORD,
    ssl: { rejectUnauthorized: false },
    max: 3,
    connectionTimeoutMillis: 15000,
    idleTimeoutMillis: 10000,
  }));
}
export function supabaseConnection() {
  const url = process.env.MVC_SUPABASE_URL || process.env.SUPABASE_URL,
    key =
      process.env.MVC_SUPABASE_SECRET_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key)
    throw new Error("Imported Supabase credentials are missing.");
  return (storage ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }));
}
export async function closeConnections() {
  if (platform) {
    const loaded = await platform.catch(() => null);
    await loaded?.dispose();
    platform = undefined;
  }
  if (postgres) {
    await postgres.end();
    postgres = undefined;
  }
}
export function loadImportedEnvironment() {
  const env = path.join(PROJECT_ROOT, ".env");
  if (fs.existsSync(env)) process.loadEnvFile(env);
}
