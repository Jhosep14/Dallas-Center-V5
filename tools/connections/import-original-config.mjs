import fs from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import crypto from "node:crypto";
import ts from "typescript";
const root = process.cwd(),
  v4 = "/Volumes/Briana/Dallas Games V.4",
  mvc = "/Users/thewanted/Backend Sample - MVC",
  folder = path.join(root, "backend/.local/connections");
fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
fs.chmodSync(folder, 0o700);
const originals = path.join(folder, "originals");
fs.mkdirSync(originals, { recursive: true, mode: 0o700 });
const files = [
  ["dallas-v4.env.local", v4 + "/.env.local"],
  ["dallas-v4.dev.vars", v4 + "/.dev.vars"],
  ["mvc.env", mvc + "/.env"],
  ["dallas-v4.wrangler.jsonc", v4 + "/wrangler.jsonc"],
];
const sources = [];
for (const [name, file] of files) {
  const content = fs.readFileSync(file);
  fs.writeFileSync(path.join(originals, name), content, { mode: 0o600 });
  fs.chmodSync(path.join(originals, name), 0o600);
  sources.push({
    source: file,
    copy: path.relative(root, path.join(originals, name)),
    sha256: crypto.createHash("sha256").update(content).digest("hex"),
  });
}
const primary = parseEnv(fs.readFileSync(v4 + "/.env.local", "utf8")),
  cloudflare = parseEnv(fs.readFileSync(v4 + "/.dev.vars", "utf8")),
  academic = parseEnv(fs.readFileSync(mvc + "/.env", "utf8"));
const envPath = path.join(root, ".env"),
  existing = fs.existsSync(envPath)
    ? parseEnv(fs.readFileSync(envPath, "utf8"))
    : {},
  active = { ...existing };
for (const [key, value] of Object.entries(primary))
  if (!active[key]) active[key] = value;
for (const [key, value] of Object.entries(academic)) {
  active["MVC_" + key] ??= value;
  if (!["PORT", "EMAIL"].includes(key) && !active[key]) active[key] = value;
}
for (const [key, value] of Object.entries(cloudflare))
  active["DALLAS_V4_WORKER_" + key] ??= value;
active.SITE_ORIGIN = "http://localhost:3100";
active.DALLAS_CONNECTIONS_MODE = "configured";
const parsed = ts.parseConfigFileTextToJson(
  v4 + "/wrangler.jsonc",
  fs.readFileSync(v4 + "/wrangler.jsonc", "utf8"),
);
if (parsed.error)
  throw new Error("Cloudflare configuration could not be parsed.");
const wrangler = parsed.config;
const bindings = {
  name: "dallas-center-v5-local-connections",
  compatibility_date: wrangler.compatibility_date || "2026-12-16",
  compatibility_flags: wrangler.compatibility_flags || ["nodejs_compat"],
  d1_databases: (wrangler.d1_databases || []).map((binding) => ({
    ...binding,
    remote: true,
  })),
  r2_buckets: (wrangler.r2_buckets || []).map((binding) => ({
    ...binding,
    remote: true,
  })),
  ...(wrangler.ai ? { ai: { ...wrangler.ai, remote: true } } : {}),
  ...(wrangler.vectorize
    ? {
        vectorize: wrangler.vectorize.map((binding) => ({
          ...binding,
          remote: true,
        })),
      }
    : {}),
  ...(wrangler.account_id ? { account_id: wrangler.account_id } : {}),
};
fs.writeFileSync(
  path.join(folder, "cloudflare.wrangler.json"),
  JSON.stringify(bindings, null, 2),
  { mode: 0o600 },
);
fs.writeFileSync(
  envPath,
  "# Imported from the original projects. Private; do not commit.\n" +
    Object.entries(active)
      .map(([key, value]) => key + "=" + JSON.stringify(value))
      .join("\n") +
    "\n",
  { mode: 0o600 },
);
fs.chmodSync(envPath, 0o600);
const inventory = {
  sources,
  activeKeys: Object.keys(active).sort(),
  bindings: {
    d1: bindings.d1_databases.map((b) => b.binding),
    r2: bindings.r2_buckets.map((b) => b.binding),
    ai: bindings.ai?.binding || null,
    vectorize: bindings.vectorize?.map((b) => b.binding) || [],
  },
  notes: [
    "V4 .env.local provider keys retained; .dev.vars provider values are placeholders and are archived separately.",
    "Original MVC server PORT/EMAIL are retained with MVC_ aliases; local server ports stay unchanged.",
    "Live database schemas are not modified by this import.",
  ],
};
fs.writeFileSync(
  path.join(folder, "inventory.json"),
  JSON.stringify(inventory, null, 2),
  { mode: 0o600 },
);
console.log(
  JSON.stringify({
    copiedSourceFiles: sources.length,
    configuredKeys: Object.keys(active).length,
    cloudflareBindings: inventory.bindings,
    secretValuesPrinted: false,
  }),
);
