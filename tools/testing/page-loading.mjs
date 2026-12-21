import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

// Run against the local Next frontend. Route every API call to a disposable
// backend, including login. No credentials or cookies from a user's browser.
const site =
  "http://localhost:" + Number(process.env.TEST_FRONTEND_PORT || 3100);
const folder = await mkdtemp(path.join(tmpdir(), "dallas-page-loading-"));
process.env.DALLAS_DATA_MODE = "fixtures";
process.env.DALLAS_DATABASE_PATH = path.join(folder, "db.sqlite");
process.env.DALLAS_LOCAL = "1";
process.env.SITE_ORIGIN = site;
const { setupDatabase } = await import("../../backend/src/db/setup.ts");
const { rawDatabase } = await import("../../backend/src/db/client.ts");
setupDatabase();
rawDatabase()
  .prepare("UPDATE users SET profile_complete=0 WHERE email=?")
  .run("admin@dallas.local");
const { app } = await import("../../backend/src/app.ts");
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
const api = "http://127.0.0.1:" + server.address().port;
let browser;
try {
  const health = await (await fetch(api + "/health")).json();
  assert.equal(health.dataMode, "fixtures");
  browser = await chromium.launch({ channel: "chrome" });
  const errors = [];
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on("pageerror", (error) => errors.push(error.message));

  let failure = "viewer";
  let viewerCount = 0,
    cardsCount = 0;
  const slowViewer = Promise.withResolvers();
  await context.route(
    /\/(graphql|api\/.*|files\/.*)(\?.*)?$/,
    async (route) => {
      const request = route.request();
      const url = new URL(request.url());
      const query =
        url.pathname === "/graphql" ? request.postDataJSON().query : "";
      const viewer = query.includes("viewer{");
      const classroom = query.includes("readClassroom(");
      if (viewer) viewerCount++;
      if (classroom) cardsCount++;
      if (
        (viewer && failure === "viewer") ||
        (classroom && failure === "cards")
      )
        return route.fulfill({
          status: 500,
          contentType: "text/plain",
          body: "Internal Server Error",
        });
      if (viewer && failure === "graphql")
        return route.fulfill({
          json: {
            data: { viewer: null },
            errors: [{ message: "Database unavailable" }],
          },
        });
      if (viewer && failure === "hanging") return;
      if (viewer && failure === "slow") {
        await slowViewer.promise;
        return route.fulfill({ json: { data: { viewer: null } } });
      }
      const response = await route.fetch({
        url: api + url.pathname + url.search,
      });
      await route.fulfill({ response });
    },
  );

  async function signIn(email) {
    const dialog = page.locator("dialog[open]");
    await dialog.locator("#auth-title").dblclick();
    assert.ok(await dialog.isVisible());
    await dialog.locator("[name=email]").fill(email);
    await dialog.locator("[name=password]").fill("DallasLocal2026!");
    await dialog.locator("button[type=submit]").click();
    await dialog.waitFor({ state: "hidden" });
  }
  async function checkHomeSpacing() {
    // Loading a module before Tailwind can cause the base reset to win over utilities.
    const spacing = await page
      .locator("#hero-section h1")
      .evaluate(
        (title) => getComputedStyle(title.previousElementSibling).marginBottom,
      );
    assert.equal(spacing, page.viewportSize().width <= 640 ? "16px" : "24px");
  }
  async function cards(count) {
    await page.locator("#class-a2-basic .mvc-classroom-card").waitFor();
    assert.equal(await page.locator(".mvc-classroom-card").count(), count);
    assert.equal(
      await page.locator(".feedback[role=alert], .gate[role=alert]").count(),
      0,
    );
  }
  for (const path of [
    "/home",
    "/home/duplicate",
    "/home-duplicate",
    "/design/home-layout",
  ]) {
    const response = await context.request.get(site + path, {
      maxRedirects: 0,
    });
    assert.equal(response.status(), 307, path);
    assert.equal(
      new URL(response.headers().location, site).href,
      site + "/",
      path,
    );
  }
  // Previously this login changed the header but left the gate loading forever.
  await page.goto(site + "/?openAuth=1");
  await page.getByRole("heading", { name: "Sigue tu curiosidad." }).waitFor();
  await checkHomeSpacing();
  assert.deepEqual(
    await page
      .locator("header nav a")
      .evaluateAll((links) => links.map((link) => link.pathname)),
    ["/", "/about", "/courses", "/games"],
  );
  await signIn("admin@dallas.local");
  await page.getByRole("heading", { name: /^Bienvenido de nuevo,/ }).waitFor();
  await page.locator('header a[href="/classroom"]').click();
  await cards(2);
  assert.equal(cardsCount, 1);
  assert.equal(await page.locator("#footer .mvc-footer-col").count(), 5);
  assert.equal(await page.locator("#footer .mvc-social-icons svg").count(), 5);
  assert.equal(
    await page.locator('#footer nav[aria-label="Legal pages"] a').count(),
    3,
  );

  failure = "";
  viewerCount = cardsCount = 0;
  await page.reload();
  await cards(2);
  assert.equal(viewerCount, 1);
  assert.equal(cardsCount, 1);
  console.log(
    "Login following a failed viewer check, navigation and refresh passed.",
  );

  for (const fault of ["graphql", "cards", "hanging"]) {
    failure = fault;
    await page.reload();
    const retry = page
      .locator(".feedback[role=alert], .gate[role=alert]")
      .getByRole("button");
    await retry.waitFor({ timeout: 18000 });
    assert.equal(await page.locator(".mvc-classroom-card").count(), 0);
    assert.doesNotMatch(
      await page.locator("body").innerText(),
      /No class is assigned/,
    );
    failure = "";
    await retry.click();
    await cards(2);
    console.log("Recovered from", fault);
  }

  await page.locator("#class-a2-basic a").click();
  await page.locator("#classwork-heading").waitFor();
  assert.equal(
    await page.locator("#classwork-heading").innerText(),
    "A2 Basic",
  );
  const create = page.locator(".mvc-classwork-create > summary");
  const editor = page.locator(
    'dialog[aria-labelledby="classwork-editor-title"][open]',
  );
  async function openEditor(name) {
    await create.click();
    await page.getByRole("button", { name, exact: true }).click();
    await editor.waitFor();
  }
  await openEditor("Create a new unit");
  await page.keyboard.press("Escape");
  await editor.waitFor({ state: "hidden" });
  await openEditor("Create a new unit");
  await editor.locator("#editor-title").fill("Speaking practice");
  await editor.getByRole("button", { name: "Save" }).click();
  await page.getByRole("heading", { name: "Speaking practice" }).waitFor();
  await openEditor("Add a new post");
  await editor
    .locator("#editor-unit")
    .selectOption({ label: "Speaking practice" });
  await editor.locator("#editor-title").fill("Introductions");
  await editor.locator("#editor-message").fill("Write a greeting.");
  await editor.getByRole("button", { name: "Save" }).click();
  const post = page.locator("article").filter({ hasText: "Write a greeting." });
  await post.locator(".mvc-classwork-item-actions > summary").click();
  await post.locator('input[name="title"]').fill("Greetings");
  await post.getByRole("button", { name: "Rename" }).click();
  await post.getByRole("heading", { name: "Greetings" }).waitFor();
  await page.locator('main a[href="/classroom"]').click();
  await cards(2);
  console.log(
    "Classwork editor, publishing, rename and return to Classroom passed.",
  );
  for (const [path, selector] of [
    ["/about", "#contact form"],
    ["/courses", ".mvc-class-card .mvc-class-teacher-photo img"],
    ["/games", 'a[href="/games/wordle"]'],
    ["/books", "#Books-Content article"],
    ["/dashboard/settings", '[name="firstName"]'],
    ["/admin-dashboard", "#directory tbody tr"],
    ["/test/dashboard", 'text="No exam attempts have been started yet."'],
    ["/test/extension", 'main h1:has-text("Exam monitoring")'],
    [
      "/test/extension/privacy",
      'main h1:has-text("Dallas Exam Monitor privacy")',
    ],
    ["/test", "#exam-access-code"],
  ]) {
    await page.goto(site + path);
    await page.locator(selector).first().waitFor();
    if (path.startsWith("/test/extension")) {
      assert.equal(await page.locator('header nav a[href="/"]').count(), 1);
      assert.equal(await page.locator("footer").count(), 1);
    }
    if (path === "/about") {
      assert.equal(
        await page.locator("[data-company-description]").innerText(),
        "",
      );
      assert.equal(await page.locator(".mvc-about-cover-grid img").count(), 6);
    }
    if (path === "/admin-dashboard") {
      const search = page.locator('#directory input[type="search"]');
      await search.fill("a2-1@dallas.local");
      assert.equal(await page.locator("#directory tbody tr").count(), 1);
      await search.clear();
      for (const id of ["groups", "assignments", "learning"]) {
        await page.locator('main a[href="#' + id + '"]').click();
        assert.equal(new URL(page.url()).hash, "#" + id);
        await page.locator("#" + id).waitFor();
      }
    }
    if (path === "/courses") {
      const groups = page.locator(".mvc-class-card");
      assert.equal(await groups.count(), 2);
      for (const group of await groups.all()) {
        const photo = group.locator(".mvc-class-teacher-photo img");
        await photo.scrollIntoViewIfNeeded();
        assert.ok(
          await photo.evaluate(async (image) => {
            await image.decode();
            return (
              image.naturalWidth > 0 && image.getBoundingClientRect().width > 0
            );
          }),
        );
        assert.equal(
          await group.locator(".mvc-class-card-schedule li").count(),
          3,
        );
      }
    }
    assert.equal(
      await page.locator(".feedback[role=alert], .gate[role=alert]").count(),
      0,
      path,
    );
    console.log(path, "loaded");
  }
  await page.goto(site + "/onboarding");
  await page.waitForURL(site + "/admin-dashboard");
  await page.locator("#directory tbody tr").first().waitFor();
  assert.equal(await page.locator('input[name="dateOfBirth"]').count(), 0);
  console.log("Admin with an incomplete learner profile bypassed onboarding.");

  await page.locator('button[popovertarget="login-menu"]').click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await page.waitForURL(site + "/");
  await page.goto(site + "/classroom");
  await page.locator(".gate h1").waitFor();
  assert.equal(await page.locator(".mvc-classroom-card").count(), 0);

  failure = "slow";
  await page.goto(site + "/classroom?openAuth=1");
  await signIn("teacher@dallas.local");
  slowViewer.resolve();
  failure = "";
  await cards(2);
  await page.goto(site + "/teacher-dashboard");
  await page.locator("#directory tbody tr").first().waitFor();
  assert.equal(await page.locator("#directory tbody tr").count(), 6);
  console.log(
    "Sign-out, guest gate and teacher login with a delayed guest response passed.",
  );

  await context.clearCookies();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(site + "/classroom?openAuth=1");
  await signIn("a2-1@dallas.local");
  await cards(1);
  assert.equal(await page.locator("#class-b2-intermediate").count(), 0);
  await page.locator("#class-a2-basic a").click();
  await post.getByRole("heading", { name: "Greetings" }).waitFor();
  assert.equal(await post.locator(".mvc-classwork-item-actions").count(), 0);
  await post.locator("details > summary").first().click();
  await post.locator('textarea[name="message"]').fill("Hello, everyone!");
  await post.locator("form button").click();
  await post.getByText("Hello, everyone!", { exact: true }).waitFor();
  await page.locator('main a[href="/classroom"]').click();
  await cards(1);
  await page.goto(site + "/");
  await page.getByRole("heading", { name: /^Bienvenido de nuevo,/ }).waitFor();
  await checkHomeSpacing();
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await page.locator('header nav a[href="/classroom"]').click();
  await cards(1);
  console.log("Mobile student sign-in and class scope passed.");
  await context.clearCookies();
  await page.goto(site + "/?openAuth=1");
  await signIn("b2-1@dallas.local");
  await page.getByRole("heading", { name: /^Welcome back,/ }).waitFor();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator('header nav a[href="/classroom"]').click();
  await page.locator("#class-b2-intermediate .mvc-classroom-card").waitFor();
  console.log(
    "Home redirects, language selection and mobile navigation passed.",
  );
  await context.clearCookies();
  failure = "viewer";
  await page.goto(site + "/?openAuth=1");
  await signIn("visitor@dallas.local");
  await page.waitForURL(site + "/onboarding");
  await page.locator('input[name="dateOfBirth"]').waitFor();
  console.log("Incomplete account reached first-login form.");
  await context.clearCookies();
  await page.goto(site + "/?openAuth=1");
  const signup = page.locator("dialog[open]");
  await signup.locator("button.text-button").click();
  await signup.locator("[name=name]").fill("Registration Check");
  await signup.locator("[name=username]").fill("registration-check");
  await signup.locator("[name=email]").fill("registration-check@example.org");
  await signup.locator("[name=password]").fill("DallasLocal2026!");
  await signup.locator("[name=confirm]").fill("DallasLocal2026!");
  await signup.locator("button[type=submit]").click();
  await page.waitForURL(site + "/onboarding");
  await page.locator('input[name="dateOfBirth"]').waitFor();
  console.log(
    "Registration after a failed viewer check reached the profile form.",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
  rawDatabase().close();
  await rm(folder, { recursive: true, force: true });
}
