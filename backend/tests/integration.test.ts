import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";
const temporary = mkdtempSync(path.join(os.tmpdir(), "dallas-v5-tests-"));
process.env.DALLAS_LOCAL = "1";
process.env.DALLAS_DATABASE_PATH = path.join(temporary, "test.sqlite");
const { setupDatabase } = await import("../src/db/setup");
setupDatabase();
const { getDatabase, rawDatabase } = await import("../src/db/client");
const { v5Sql } = await import("../src/db/live");
const { app } = await import("../src/app");
const { operations } = await import("../src/routes/operations");
const server = app.listen(0, "127.0.0.1");
await new Promise<void>((resolve) => server.once("listening", resolve));
const address = server.address() as { port: number };
const base = `http://127.0.0.1:${address.port}`;
after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  rawDatabase().close();
  rmSync(temporary, { recursive: true, force: true });
});
class Client {
  cookies = new Map<string, string>();
  async call(
    route: string,
    method = "GET",
    body?: unknown,
    query?: unknown,
    params?: unknown,
    headers: Record<string, string> = {},
  ) {
    const op = operations.find((o) => o.path === route && o.method === method);
    assert.ok(op, `${method} ${route} registered`);
    const response = await fetch(base + "/graphql", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...headers,
        cookie: [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "),
      },
      body: JSON.stringify({
        query: `${method === "GET" ? "query" : "mutation"}($input:OperationInput){${op.field}(input:$input){status body}}`,
        variables: { input: { body, query, params } },
      }),
    });
    for (const value of response.headers.getSetCookie()) {
      const [name, token] = value.split(";")[0].split("=");
      this.cookies.set(name, token);
    }
    const json: any = await response.json();
    assert.equal(json.errors, undefined, JSON.stringify(json.errors));
    return json.data[op.field] as { status: number; body: any };
  }
  async login(email: string) {
    const result = await this.call("/api/auth/login", "POST", {
      email,
      password: "DallasLocal2026!",
    });
    assert.equal(result.status, 200, JSON.stringify(result.body));
    return result.body.session;
  }
}
const guest = new Client(),
  admin = new Client(),
  teacher = new Client(),
  student = new Client(),
  visitor = new Client();
test("local platform integration", async (t) => {
  await t.test("only fictional data with requested classes", async () => {
    const r = await guest.call("/api/courses");
    assert.equal(r.status, 200);
    assert.deepEqual(
      r.body.courses.map((c: any) => c.name),
      ["A2 Basic", "B2 Intermediate"],
    );
    for (const course of r.body.courses) {
      assert.deepEqual(
        course.schedule.map(({ weekday, start_time, end_time }: any) => [
          weekday,
          start_time,
          end_time,
        ]),
        [
          [1, "14:00", "16:00"],
          [3, "14:00", "16:00"],
          [5, "14:00", "16:00"],
        ],
      );
    }
    assert.equal(
      rawDatabase()
        .prepare("SELECT COUNT(*) AS n FROM users WHERE role='student'")
        .get()?.n,
      6,
    );
  });
  await t.test(
    "guest cannot query books, classroom or exam status",
    async () => {
      for (const route of ["/api/books", "/api/classroom", "/api/test/status"])
        assert.equal((await guest.call(route)).status, 401, route);
    },
  );
  await t.test("roles sign in", async () => {
    assert.equal((await admin.login("admin@dallas.local")).role, "admin");
    await teacher.login("teacher@dallas.local");
    await student.login("a2-1@dallas.local");
    await visitor.login("visitor@dallas.local");
  });
  await t.test(
    "one viewer read and two classroom reads with the V5 table names",
    async (t) => {
      const db = await getDatabase();
      const sqlite = rawDatabase();
      // Exercise the live SQL name translation against this test's own rows.
      const tables = sqlite
        .prepare("SELECT name FROM sqlite_master WHERE type='table'")
        .all();
      for (const { name } of tables)
        sqlite.exec(`CREATE TEMP VIEW "v5_${name}" AS SELECT * FROM "${name}"`);
      const prepare = db.prepare.bind(db);
      const spy = t.mock.method(db, "prepare", (sql: string) =>
        prepare(v5Sql(sql)),
      );
      const viewer = await admin.call("/api/auth/session");
      assert.equal(viewer.body.session.role, "admin");
      assert.equal(spy.mock.callCount(), 1);
      const cards = await admin.call("/api/classroom", "GET", undefined, {
        view: "cards",
      });
      assert.equal(cards.body.groups.length, 2);
      assert.equal(spy.mock.callCount(), 3);
      assert.ok(
        cards.body.groups.every(
          (g: any) => !("students" in g) && !("schedule" in g),
        ),
      );
      const full = await teacher.call("/api/classroom");
      assert.equal(full.body.groups.length, 2);
      for (const group of full.body.groups) {
        assert.equal(group.students.length, 3);
        assert.equal(group.schedule.length, 3);
      }
      const results = await Promise.all([
        student.call("/api/classroom", "GET", undefined, { view: "cards" }),
        visitor.call("/api/classroom", "GET", undefined, { view: "cards" }),
        admin.call("/api/test/status"),
      ]);
      assert.deepEqual(
        results[0].body.groups.map((g: any) => g.id),
        ["a2-basic"],
      );
      assert.equal(results[1].status, 403);
      assert.ok(results[2].body.exams.length > 0);
      for (const { name } of tables) sqlite.exec(`DROP VIEW temp."v5_${name}"`);
    },
  );
  await t.test(
    "only admins can fetch the assessment catalog and speaking scenario",
    async () => {
      async function ask(client: Client, field: string) {
        const response = await fetch(base + "/graphql", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            cookie: [...client.cookies]
              .map(([key, value]) => key + "=" + value)
              .join("; "),
          },
          body: JSON.stringify({ query: "{ " + field + " }" }),
        });
        return (await response.json()) as {
          data?: Record<string, any>;
          errors?: unknown[];
        };
      }
      const catalog = "assessmentUnits {number activities{href}}";
      const scenario = "vacationAssessment {goals{id}}";
      for (const field of [catalog, scenario]) {
        for (const client of [guest, visitor, student, teacher]) {
          const response = await ask(client, field);
          assert.ok(response.errors?.length);
          assert.ok(!response.data);
        }
      }
      const units = (await ask(admin, catalog)).data?.assessmentUnits;
      assert.deepEqual(
        units.map((unit: { number: number }) => unit.number),
        [1, 2],
      );
      assert.equal(
        (await ask(admin, scenario)).data?.vacationAssessment.goals.length,
        8,
      );
      for (const [group, ids] of [
        ["female", ["02", "04"]],
        ["male", ["01", "03"]],
      ] as const) {
        const query = `vacationAssessment(group: ${group}) { profile { id name portrait } brief { title objectives { goals } } goals { id value } }`;
        const result = await ask(admin, query);
        assert.equal(result.errors, undefined);
        const card = result.data?.vacationAssessment;
        assert.ok(ids.some((id) => id === card.profile.id));
        assert.equal(card.goals[0].value, card.profile.name);
        assert.equal(card.brief.objectives.length, 3);
        assert.ok((await ask(student, query)).errors?.length);
      }
      const withoutRound = await ask(guest, "listenPlacePractice {word}");
      assert.ok(withoutRound.errors?.length);
      assert.ok(!withoutRound.data);
    },
  );
  await t.test("visitor has empty books and no classroom", async () => {
    assert.deepEqual((await visitor.call("/api/books")).body.books, []);
    assert.equal((await visitor.call("/api/classroom")).status, 403);
  });
  await t.test(
    "student receives only class book and own classroom",
    async () => {
      assert.deepEqual(
        (await student.call("/api/books")).body.books.map((b: any) => b.id),
        ["voices-a2-student"],
      );
      const r = await student.call("/api/classroom");
      assert.equal(r.body.groups.length, 1);
      assert.equal(r.body.groups[0].id, "a2-basic");
      assert.deepEqual(r.body.groups[0].students, []);
      assert.equal(
        (
          await student.call("/api/classwork", "GET", undefined, {
            classId: "b2-intermediate",
          })
        ).status,
        403,
      );
    },
  );
  await t.test(
    "concurrent guest starts allow exactly two different games",
    async () => {
      const games = ["wordle", "connections", "strands"];
      const results = await Promise.all(
        games.map((gameId) =>
          guest.call("/api/usage/start", "POST", {
            gameId,
            requestId: crypto.randomUUID(),
            deviceToken: "test-guest-token-at-least-twenty-characters",
          }),
        ),
      );
      assert.equal(results.filter((r) => r.body.allowed).length, 2);
      assert.equal(results.filter((r) => r.status === 429).length, 1);
    },
  );
  await t.test("request retry is idempotent; next round blocked", async () => {
    const body = { gameId: "wordle", requestId: crypto.randomUUID() };
    const a = await student.call("/api/usage/start", "POST", body),
      b = await student.call("/api/usage/start", "POST", body);
    assert.equal(a.body.allowed, true);
    assert.equal(b.body.consumed, false);
    assert.equal(a.body.usageId, b.body.usageId);
    assert.equal(
      (
        await student.call("/api/usage/start", "POST", {
          ...body,
          requestId: crypto.randomUUID(),
        })
      ).status,
      429,
    );
  });
  await t.test(
    "admin replays keep distinct authorized rounds and results",
    async () => {
      const start = (requestId: string) =>
        admin.call("/api/usage/start", "POST", { gameId: "wordle", requestId });
      const requestId = crypto.randomUUID();
      const [first, retry] = await Promise.all([
        start(requestId),
        start(requestId),
      ]);
      assert.equal(first.body.allowed, true);
      assert.equal(first.body.consumed, false);
      assert.equal(first.body.usageId, retry.body.usageId);
      const finish = async (level: string) => {
        const play = await admin.call("/api/game-content", "GET", undefined, {
          game: "wordle",
          level,
          block: 1,
        });
        assert.equal(play.status, 200, JSON.stringify(play.body));
        const saved = await admin.call("/api/progress", "POST", {
          game: "wordle",
          level,
          block: 1,
          attempt: { setId: play.body.set.id, correct: 1, total: 1 },
        });
        assert.equal(saved.body.persisted, true, JSON.stringify(saved.body));
      };
      await finish("A2");
      const second = await start(crypto.randomUUID());
      assert.equal(second.body.allowed, true);
      assert.notEqual(first.body.usageId, second.body.usageId);
      await finish("B2");
      const results = rawDatabase()
        .prepare("SELECT user_id FROM game_results WHERE id IN (?,?)")
        .all(first.body.usageId, second.body.usageId);
      assert.equal(results.length, 2);
      assert.equal(results[0].user_id, results[1].user_id);
      const stolen = new Client();
      stolen.cookies = new Map(teacher.cookies);
      const key = "dallas-round-wordle";
      stolen.cookies.set(key, admin.cookies.get(key)!);
      const denied = await stolen.call("/api/game-content", "GET", undefined, {
        game: "wordle",
        level: "B2",
        block: 1,
      });
      assert.equal(denied.status, 403);
    },
  );
  await t.test("content requires a valid authorized play", async () => {
    const r = await teacher.call("/api/game-content", "GET", undefined, {
      game: "wordle",
      level: "B2",
      block: 1,
    });
    assert.equal(r.status, 403);
  });
  await t.test(
    "authorized content retries keep the same set; forged result rejected",
    async () => {
      const q = { game: "wordle", level: "A2", block: 1 };
      const a = await student.call("/api/game-content", "GET", undefined, q),
        b = await student.call("/api/game-content", "GET", undefined, {
          ...q,
          seed: 1234,
        });
      assert.equal(a.status, 200, JSON.stringify(a.body));
      assert.equal(a.body.set.id, b.body.set.id);
      const forged = await student.call("/api/progress", "POST", {
        game: "wordle",
        level: "A2",
        block: 1,
        attempt: { setId: "forged-set", correct: 5, total: 5 },
      });
      assert.equal(forged.status, 400);
      const saved = await student.call("/api/progress", "POST", {
        game: "wordle",
        level: "A2",
        block: 1,
        attempt: { setId: a.body.set.id, correct: 1, total: 1 },
      });
      assert.equal(saved.status, 200, JSON.stringify(saved));
      assert.equal(
        (await student.call("/api/game-content", "GET", undefined, q)).status,
        429,
      );
    },
  );
  await t.test(
    "teacher publishes classwork; student replies and submits",
    async () => {
      const unit = await teacher.call("/api/classwork", "POST", {
        classId: "a2-basic",
        kind: "unit",
        title: "Unit test",
      });
      assert.equal(unit.status, 200);
      const item = await teacher.call("/api/classwork", "POST", {
        classId: "a2-basic",
        kind: "post",
        unitId: unit.body.id,
        title: "Reading task",
        message: "Read and respond.",
      });
      assert.equal(item.status, 200);
      assert.equal(
        (
          await student.call("/api/classwork/participate", "POST", {
            classId: "a2-basic",
            itemId: item.body.id,
            kind: "reply",
            message: "My answer",
          })
        ).status,
        200,
      );
      const cards = await student.call("/api/classroom", "GET", undefined, {
        view: "cards",
      });
      assert.deepEqual(cards.body.groups[0].latest, {
        title: "Reading task",
        unit: "Unit test",
      });
      const panel = await student.call("/api/classwork", "GET", undefined, {
        classId: "a2-basic",
      });
      assert.equal(
        panel.body.units[0].items[0].replies[0].message,
        "My answer",
      );
      assert.equal(
        (
          await student.call("/api/classwork/participate", "POST", {
            classId: "a2-basic",
            itemId: item.body.id,
            kind: "submission",
            url: "https://example.org/homework",
          })
        ).status,
        200,
      );
      assert.equal(
        (
          await student.call("/api/classwork", "POST", {
            classId: "a2-basic",
            kind: "unit",
            title: "Unauthorized",
          })
        ).status,
        403,
      );
      const invalid = await student.call("/api/classwork/participate", "POST", {
        classId: "a2-basic",
        itemId: item.body.id,
        kind: "submission",
        fileKey: "stolen-upload",
      });
      assert.equal(invalid.status, 400);
      assert.equal(
        (
          await teacher.call("/api/classwork", "PATCH", {
            classId: "a2-basic",
            kind: "unit",
            id: unit.body.id,
            remove: true,
          })
        ).status,
        200,
      );
      assert.equal(
        rawDatabase().prepare("SELECT COUNT(*) AS n FROM class_replies").get()
          ?.n,
        0,
      );
    },
  );
  await t.test(
    "student cannot create assignments; admin can enroll visitors",
    async () => {
      assert.equal(
        (await student.call("/api/assignments", "POST", { game: "wordle" }))
          .status,
        403,
      );
      assert.equal(
        (
          await admin.call("/api/admin/enroll", "POST", {
            userId: "local-visitor",
            classId: "b2-intermediate",
          })
        ).status,
        200,
      );
      assert.equal(
        (await visitor.call("/api/auth/session")).body.session.role,
        "student",
      );
    },
  );
  await t.test(
    "fresh assignment, quota and points are scoped to the current account",
    async () => {
      const group = await teacher.call("/api/assignment-groups", "POST", {
        name: "A2 practice",
        userIds: ["a2-1"],
      });
      assert.equal(group.status, 200);
      const assigned = await teacher.call("/api/assignments", "POST", {
        groupId: group.body.id,
        game: "wordle",
        level: "A2",
        requiredSets: 2,
      });
      assert.equal(assigned.status, 200);
      const [learner, instructor, dashboard, games, history] =
        await Promise.all([
          student.call("/api/auth/session"),
          teacher.call("/api/auth/session"),
          teacher.call("/api/assignments"),
          student.call("/api/game-assignments"),
          teacher.call("/api/learning"),
        ]);
      assert.deepEqual(learner.body.session.assignedGameLevels, {
        wordle: "A2",
      });
      assert.equal(learner.body.session.sessionsUsedToday, 1);
      assert.equal(learner.body.session.dailyPoints, 20);
      assert.equal(learner.body.session.totalPoints, 20);
      assert.deepEqual(instructor.body.session.assignedGameLevels, {});
      assert.equal(instructor.body.session.sessionsUsedToday, 0);
      assert.equal(instructor.body.session.accessibleBookIds.length, 2);
      assert.deepEqual(dashboard.body.groups[0].members, [{ user_id: "a2-1" }]);
      assert.equal(dashboard.body.assignments[0].user_id, "a2-1");
      assert.equal(games.body.assignments[0].remainingSets, 2);
      assert.equal(history.body.results[0].user_id, "a2-1");
    },
  );
  await t.test(
    "DRAGOP shares the daily limit except for authenticated admins",
    async () => {
      const start = (client: Client) =>
        client.call("/api/usage/start", "POST", {
          gameId: "dragop",
          requestId: crypto.randomUUID(),
          role: "admin",
        });
      for (const client of [student, teacher, admin]) {
        assert.equal((await start(client)).status, 200);
        assert.equal(
          (await start(client)).status,
          client === admin ? 200 : 429,
        );
      }
    },
  );
  await t.test("schedule rejects overlaps and invalid times", async () => {
    assert.equal(
      (
        await admin.call("/api/admin/schedule", "POST", {
          classId: "a2-basic",
          weekday: 1,
          startTime: "14:15",
          endTime: "15:00",
        })
      ).status,
      400,
    );
    assert.equal(
      (
        await admin.call("/api/admin/schedule", "POST", {
          classId: "a2-basic",
          weekday: 3,
          startTime: "29:00",
          endTime: "30:00",
        })
      ).status,
      400,
    );
  });
  await t.test(
    "last administrator cannot be demoted or suspended",
    async () => {
      assert.equal(
        (
          await admin.call("/api/users", "PATCH", {
            id: "local-admin",
            role: "visitor",
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await admin.call("/api/users", "PATCH", {
            id: "local-admin",
            accountStatus: "suspended",
          })
        ).status,
        400,
      );
    },
  );
  await t.test("a teacher cannot inspect another teacher’s exam", async () => {
    rawDatabase()
      .prepare(
        "INSERT INTO users(id,google_subject,email,role,created_at,updated_at,last_login_at) VALUES('other-teacher','local:other-teacher','other@dallas.local','teacher',?,?,?)",
      )
      .run(...Array(3).fill(new Date().toISOString()));
    const before = await teacher.call(
      "/api/test/teacher/attempts/[attemptId]",
      "GET",
      undefined,
      undefined,
      { attemptId: "unmanaged" },
    );
    assert.equal(before.status, 403);
  });
  await t.test(
    "typed GraphQL catalog and authentication contracts",
    async () => {
      const response = await fetch(base + "/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query:
            "query{viewer{id} courseCatalog{ id name monthlyPrice schedule{weekday startTime} }}",
        }),
      });
      const result: any = await response.json();
      assert.equal(result.errors, undefined);
      assert.equal(result.data.viewer, null);
      assert.equal(result.data.courseCatalog.length, 2);
      const rejected = await fetch(base + "/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query:
            'mutation{signIn(input:{usernameOrEmail:"admin@dallas.local",password:"incorrect"}){id}}',
        }),
      });
      const failure: any = await rejected.json();
      assert.equal(failure.errors[0].extensions.status, 401);
    },
  );
  await t.test(
    "signed-in exam code, CSRF, attempt submission and teacher scope",
    async () => {
      const { exams, examAccessCode } =
        await import("../src/models/exams/exams");
      const exam = exams.find(
        (e) => e.section !== "Speaking" && e.available !== false,
      )!;
      const access = await student.call("/api/test/access", "POST", {
        code: examAccessCode(exam),
      });
      assert.equal(access.status, 200, JSON.stringify(access.body));
      assert.equal(
        (await student.call("/api/test/attempts", "POST", { examId: exam.id }))
          .status,
        403,
      );
      const headers = { "x-csrf-token": access.body.csrfToken };
      const started = await student.call(
        "/api/test/attempts",
        "POST",
        { examId: exam.id },
        undefined,
        undefined,
        headers,
      );
      assert.equal(started.status, 201, JSON.stringify(started.body));
      const id = started.body.attempt.id;
      const status = await student.call("/api/test/status");
      const paper = status.body.exams.find((row: any) => row.id === exam.id);
      assert.equal(paper.activeAttemptId, id);
      assert.equal(paper.activeAttemptStatus, "in-progress");
      assert.equal(paper.previewAttemptId, null);
      assert.equal(paper.questions, undefined);
      assert.deepEqual((await visitor.call("/api/test/status")).body.exams, []);
      const submitted = await student.call(
        "/api/test/attempts/[attemptId]/submit",
        "POST",
        { answers: {}, flagged: [] },
        undefined,
        { attemptId: id },
        headers,
      );
      assert.equal(submitted.status, 200, JSON.stringify(submitted.body));
      assert.equal(
        (
          await teacher.call(
            "/api/test/teacher/attempts/[attemptId]",
            "GET",
            undefined,
            undefined,
            { attemptId: id },
          )
        ).status,
        200,
      );
      const other = new Client();
      await other.login("b2-1@dallas.local");
      assert.equal(
        (
          await other.call(
            "/api/test/attempts/[attemptId]",
            "GET",
            undefined,
            undefined,
            { attemptId: id },
          )
        ).status,
        401,
      );
    },
  );
  await t.test(
    "administrator edits profile fields without changing enrollment",
    async () => {
      const update = await admin.call("/api/users", "PATCH", {
        id: "a2-2",
        email: "nico.updated@dallas.local",
        dateOfBirth: "2001-05-12",
      });
      assert.equal(update.status, 200, JSON.stringify(update.body));
      const user = rawDatabase()
        .prepare("SELECT email,date_of_birth,role FROM users WHERE id=?")
        .get("a2-2");
      assert.equal(user?.email, "nico.updated@dallas.local");
      assert.equal(user?.date_of_birth, "2001-05-12");
      assert.equal(user?.role, "student");
      assert.equal(
        (
          await admin.call("/api/users", "PATCH", {
            id: "a2-2",
            dateOfBirth: "2001-02-31",
          })
        ).status,
        400,
      );
      assert.equal(
        (
          await student.call("/api/users", "PATCH", {
            id: "a2-2",
            email: "forbidden@dallas.local",
          })
        ).status,
        403,
      );
    },
  );
  await t.test(
    "contact messages save locally and report delivery honestly",
    async () => {
      const r = await guest.call("/api/contact", "POST", {
        name: "Test sender",
        email: "test@example.org",
        message: "Local test",
      });
      assert.equal(r.status, 200);
      assert.equal(r.body.delivery, "local_saved");
    },
  );
});
