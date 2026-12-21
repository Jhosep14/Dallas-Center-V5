import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { PROJECT_ROOT } from "../src/config/environment";
function sources(folder: string): string[] {
  return fs
    .readdirSync(folder, { withFileTypes: true })
    .flatMap((entry) =>
      entry.isDirectory()
        ? sources(path.join(folder, entry.name))
        : /\.(ts|tsx|mjs)$/.test(entry.name)
          ? [path.join(folder, entry.name)]
          : [],
    );
}
test("frontend and backend keep independent runtime boundaries", () => {
  const violations: string[] = [];
  for (const app of ["frontend", "backend"])
    for (const file of sources(path.join(PROJECT_ROOT, app, "src"))) {
      const source = fs.readFileSync(file, "utf8");
      for (const match of source.matchAll(
        /(?:from\s+|import\s*\()["']([^"']+)["']/g,
      )) {
        const target = match[1];
        if (
          (app === "frontend" && target.includes("/backend/")) ||
          (app === "backend" &&
            (target.includes("/frontend/") || target.startsWith("next/")))
        )
          violations.push(`${path.relative(PROJECT_ROOT, file)}: ${target}`);
      }
    }
  assert.deepEqual(violations, []);
});
