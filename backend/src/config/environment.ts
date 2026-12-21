import path from "node:path";
import { fileURLToPath } from "node:url";
export const BACKEND_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../..",
);
export const PROJECT_ROOT = path.resolve(BACKEND_ROOT, "..");
export const LOCAL_ROOT = path.join(BACKEND_ROOT, ".local");
export const FILE_ROOT = path.join(LOCAL_ROOT, "files");
export const SITE_ORIGIN = process.env.SITE_ORIGIN || "http://localhost:3100";
export const LIMA_TIME_ZONE = "America/Lima";
