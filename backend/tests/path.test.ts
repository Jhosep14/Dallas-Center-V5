import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
const temporary = mkdtempSync(path.join(os.tmpdir(), "dallas-v5-path-"));
process.env.DALLAS_LOCAL = "1";
process.env.DALLAS_DATABASE_PATH = path.join(temporary, "test.sqlite");
const { setupDatabase } = await import("../src/db/setup");
setupDatabase();
const { rawDatabase } = await import("../src/db/client");
const { app } = await import("../src/app");
const { operations } = await import("../src/routes/operations");
const { PATH_UNITS } = await import("../src/models/path/units");
const { pathRound } = await import("../src/models/path/rounds");
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const { port } = server.address() as { port: number };
after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rawDatabase().close();
  rmSync(temporary, { recursive: true, force: true });
});

const units = PATH_UNITS.A1!;
const activities = units.flatMap((unit) => unit.activities);

function client() {
  let cookie = "";
  return async (route: string, method = "GET", input: object = {}) => {
    const { field } = operations.find(
      (item) => item.path === route && item.method === method,
    )!;
    const response = await fetch(`http://127.0.0.1:${port}/graphql`, {
      method: "POST",
      headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({
        query: `${method === "GET" ? "query" : "mutation"}($input:OperationInput){${field}(input:$input){status body}}`,
        variables: { input },
      }),
    });
    cookie =
      response.headers
        .getSetCookie()
        .map((value) => value.split(";")[0])
        .join("; ") || cookie;
    return ((await response.json()) as any).data[field] as {
      status: number;
      body: any;
    };
  };
}
async function signedIn(email: string) {
  const call = client();
  await call("/api/auth/login", "POST", {
    body: { email, password: "DallasLocal2026!" },
  });
  return call;
}
const states = (body: any) =>
  body.units.flatMap((unit: any) =>
    unit.activities.map((activity: any) => activity.state),
  );

test("every game activity has a full round from its own unit", () => {
  assert.equal(units.length, 4);
  assert.equal(new Set(activities.map(({ id }) => id)).size, activities.length);
  for (const unit of units)
    for (const { game } of unit.activities) {
      if (!game) continue;
      const { content } = pathRound(game, "A1", unit) as { content: any };
      if (game === "the-grammar") {
        assert.equal(content.sentences.length, 10);
        assert.ok(
          content.sentences.every(
            (s: any) => s.progressionUnit === unit.number,
          ),
        );
      } else if (game === "deep-vocabulary") {
        assert.equal(content.questions.length, 10);
        assert.equal(
          new Set(content.questions.map((q: any) => q.termId)).size,
          10,
        );
        assert.equal(
          new Set(content.questions.map((q: any) => q.category)).size,
          2,
        );
      } else if (game === "word-blast") assert.ok(content.deck.length);
      else assert.equal(content.progressionUnit, unit.number);
    }
});

test("guests see a locked path and cannot open activities", async () => {
  const call = client();
  const { body } = await call("/api/path");
  assert.equal(body.level, "A1");
  assert.ok(states(body).every((state: string) => state === "locked"));
  const activity = await call("/api/path/activity", "GET", {
    query: { id: activities[0].id },
  });
  assert.equal(activity.status, 401);
});

test("levels above the learner stay locked", async () => {
  const call = await signedIn("a2-1@dallas.local");
  const { body } = await call("/api/path");
  assert.deepEqual(
    body.levels.filter((level: any) => !level.locked).map((l: any) => l.id),
    ["A1", "A1+", "A2"],
  );
  const locked = await call("/api/path", "GET", { query: { level: "B1" } });
  assert.equal(locked.status, 403);
});

test("activities unlock in order without using daily plays", async () => {
  const call = await signedIn("a2-1@dallas.local");
  const complete = (body: object) =>
    call("/api/path/complete", "POST", { body });
  assert.equal((await complete({ id: activities[1].id })).status, 403);
  await complete({ id: activities[0].id });
  await complete({ id: activities[1].id });
  const grammar = activities[2].id;
  assert.equal(
    (await complete({ id: grammar, correct: 11, total: 10 })).status,
    400,
  );
  assert.equal(
    (await complete({ id: grammar, correct: 7, total: 10 })).body.completed,
    false,
  );
  for (let play = 0; play < 3; play++)
    assert.equal(
      (await call("/api/path/activity", "GET", { query: { id: grammar } }))
        .status,
      200,
    );
  assert.equal(
    (await complete({ id: grammar, correct: 8, total: 10 })).body.completed,
    true,
  );
  assert.deepEqual(states((await call("/api/path")).body).slice(0, 5), [
    "done",
    "done",
    "done",
    "open",
    "locked",
  ]);
  for (const table of ["usage_events", "game_results", "game_rounds"])
    assert.equal(
      rawDatabase().prepare(`SELECT COUNT(*) AS n FROM ${table}`).get()!.n,
      0,
    );
});
