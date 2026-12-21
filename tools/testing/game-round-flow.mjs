import { assertFixtureMode } from "./assert-fixture-mode.mjs";
await assertFixtureMode();
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync } from "node:crypto";
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const db = new DatabaseSync("backend/.local/dallas-v5.sqlite");
db.exec("PRAGMA foreign_keys=ON");
const id = "round-check-" + Date.now(),
  email = id + "@dallas.local",
  salt = randomBytes(16).toString("hex"),
  now = new Date().toISOString();
db.prepare(
  `INSERT INTO users(id,google_subject,email,role,first_name,last_name,username,username_normalized,english_level,profile_complete,password_hash,created_at,updated_at,last_login_at) VALUES(?,?,?,'admin','Round','Check',?,?,'B2',1,?,?,?,?)`,
).run(
  id,
  "local:" + id,
  email,
  id,
  id,
  `scrypt:${salt}:${scryptSync("DallasLocal2026!", salt, 64).toString("hex")}`,
  now,
  now,
  now,
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
try {
  await page.goto("http://localhost:3100");
  await page.evaluate(async (email) => {
    await fetch("/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query: "mutation($input:LoginInput!){signIn(input:$input){id}}",
        variables: {
          input: { usernameOrEmail: email, password: "DallasLocal2026!" },
        },
      }),
    });
  }, email);
  await page.goto("http://localhost:3100/games/wordle");
  await page.getByText("BLOCK 1", { exact: false }).first().waitFor();
  const target = await page.evaluate(async () => {
    const response = await fetch("/graphql", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        query:
          "query($input:OperationInput){readGameContent(input:$input){status body}}",
        variables: {
          input: { query: { game: "wordle", level: "B2", block: "1" } },
        },
      }),
    });
    const result = await response.json();
    return result.data.readGameContent.body.set.content.targetWord;
  });
  assert.equal(typeof target, "string");
  await page.getByRole("button", { name: "START GAME", exact: true }).click();
  await page.keyboard.type(target);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(600);
  const result = db
    .prepare(
      "SELECT score,max_score,passed FROM game_results WHERE user_id=? AND game_code=?",
    )
    .get(id, "wordle");
  assert.ok(result);
  assert.equal(result.passed, 1);
  await page.goto("http://localhost:3100/games/wordle");
  await page
    .getByText("You have already played this game today. Come back tomorrow.")
    .waitFor();
  await page.goto("http://localhost:3100/games/party-pop");
  await page.getByRole("button", { name: "Let’s pop" }).click();
  await page.waitForTimeout(800);
  assert.ok(
    db
      .prepare(
        "SELECT id FROM game_rounds WHERE subject_id=? AND game_code='party-pop'",
      )
      .get(id),
    "Party Pop authorized content loaded",
  );
  console.log(
    "Wordle completion → persisted result → replay blocked; Party Pop start → authorized round: passed.",
  );
} finally {
  await browser.close();
  for (const table of ["game_results", "game_progress"])
    db.prepare(
      `DELETE FROM ${table} WHERE ${table === "game_results" ? "user_id" : "account_key"}=?`,
    ).run(id);
  db.prepare("DELETE FROM game_rounds WHERE subject_id=?").run(id);
  db.prepare("DELETE FROM usage_events WHERE subject_id=?").run(id);
  db.prepare("DELETE FROM sessions WHERE user_id=?").run(id);
  db.prepare("DELETE FROM users WHERE id=?").run(id);
  db.close();
}
