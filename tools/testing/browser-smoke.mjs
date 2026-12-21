import { assertFixtureMode } from "./assert-fixture-mode.mjs";
await assertFixtureMode();
import { DatabaseSync } from "node:sqlite";
import { randomBytes, scryptSync } from "node:crypto";
import { chromium } from "@playwright/test";
import fs from "node:fs/promises";
const db = new DatabaseSync("backend/.local/dallas-v5.sqlite");
db.exec("PRAGMA foreign_keys=ON");
const checkId = "browser-check-" + Date.now(),
  checkEmail = checkId + "@dallas.local",
  salt = randomBytes(16).toString("hex"),
  password = "DallasLocal2026!",
  now = new Date().toISOString();
db.prepare(
  `INSERT INTO users(id,google_subject,email,role,first_name,last_name,username,username_normalized,english_level,profile_complete,password_hash,created_at,updated_at,last_login_at) VALUES(?,?,?,'admin','Browser','Check',?,?,'B2',1,?,?,?,?)`,
).run(
  checkId,
  "local:" + checkId,
  checkEmail,
  checkId,
  checkId,
  `scrypt:${salt}:${scryptSync(password, salt, 64).toString("hex")}`,
  now,
  now,
  now,
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
await fs.mkdir("docs/screenshots", { recursive: true });
const results = [],
  errors = [];
const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  }),
  page = await context.newPage();
page.on("pageerror", (e) => errors.push(e.message));
try {
for (const url of ["/", "/about", "/courses", "/games"]) {
  const response = await page.goto("http://localhost:3100" + url);
  await page.waitForTimeout(1200);
  results.push({
    url,
    status: response.status(),
    heading: await page.locator("h1").first().textContent(),
    overflow: await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 2,
    ),
  });
  if (url === "/" || url === "/about")
    await page.screenshot({
      path: `docs/screenshots/${url === "/" ? "home" : "about"}-desktop.png`,
      fullPage: true,
    });
}
await page.goto("http://localhost:3100");
// Authenticate through the same GraphQL operation used by the form.
const login = await page.evaluate(async (email) => {
  const r = await fetch("/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      query:
        "mutation($input:OperationInput){writeAuthLoginPost(input:$input){status body}}",
      variables: { input: { body: { email, password: "DallasLocal2026!" } } },
    }),
  });
  return r.json();
}, checkEmail);
if (login.data?.writeAuthLoginPost.status !== 200)
  throw new Error(JSON.stringify(login));
for (const url of [
  "/admin-dashboard",
  "/teacher-dashboard",
  "/classroom",
  "/classroom/a2-basic/activities",
  "/books",
  "/dashboard/settings",
  "/test",
  "/test/dashboard",
  "/admin-console",
  "/games/wordle",
  "/games/connections",
  "/games/spelling-bee",
  "/games/strands",
  "/games/deep-vocabulary",
  "/games/hidden-words",
  "/games/the-grammar",
  "/games/browser",
  "/games/processing-information",
  "/games/party-pop",
  "/games/word-association",
]) {
  const response = await page.goto("http://localhost:3100" + url);
  await page.waitForTimeout(url.includes("/games/") ? 2200 : 800);
  results.push({
    url,
    status: response.status(),
    text: (await page.locator("body").innerText()).slice(0, 140),
    overflow: await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 2,
    ),
  });
  if (
    url.includes("/games/") &&
    !url.endsWith("word-association") &&
    /SESSION LIMIT REACHED|Unable to load|could not be loaded/.test(
      await page.locator("body").innerText(),
    )
  )
    errors.push(`Game failed to initialize: ${url}`);
  if (["/admin-dashboard", "/classroom", "/games/wordle"].includes(url))
    await page.screenshot({
      path: `docs/screenshots/${url.split("/").pop()}-desktop.png`,
      fullPage: true,
    });
}
await context.close();
const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
  }),
  phone = await mobile.newPage();
for (const url of ["/", "/about", "/courses", "/games"]) {
  await phone.goto("http://localhost:3100" + url);
  await phone.waitForTimeout(800);
  results.push({
    url,
    mobile: true,
    overflow: await phone.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 2,
    ),
  });
  if (url === "/" || url === "/about")
    await phone.screenshot({
      path: `docs/screenshots/${url === "/" ? "home" : "about"}-mobile.png`,
      fullPage: true,
    });
}
} catch(error){errors.push(error.stack||error.message);} finally {
await browser.close();
db.prepare("DELETE FROM game_rounds WHERE subject_id=?").run(checkId);
db.prepare("DELETE FROM usage_events WHERE subject_id=?").run(checkId);
db.prepare("DELETE FROM sessions WHERE user_id=?").run(checkId);
db.prepare("DELETE FROM users WHERE id=?").run(checkId);
db.close();
}
await fs.writeFile(
  "docs/browser-smoke.json",
  JSON.stringify({ results, errors }, null, 2),
);
console.log(JSON.stringify({ results, errors }, null, 2));
if (errors.length || results.some((r) => r.status >= 400 || r.overflow))
  process.exitCode = 1;
