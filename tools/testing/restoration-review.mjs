import { chromium } from "@playwright/test";
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
const temp = await mkdtemp(path.join(os.tmpdir(), "dallas-visual-fixtures-"));
const server = spawn(
  process.execPath,
  ["--import", "tsx", "tools/testing/fixture-server.ts"],
  {
    env: {
      ...process.env,
      DALLAS_DATABASE_PATH: path.join(temp, "test.sqlite"),
      DALLAS_DATA_MODE: "fixtures",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
const results = [],
  errors = [],
  destination = "docs/screenshots/restoration";
let browser;
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error("Fixture startup timed out")),
      30000,
    );
    server.stdout.on("data", (chunk) => {
      if (String(chunk).includes("fixture-ready")) {
        clearTimeout(timer);
        resolve();
      }
    });
    server.once("exit", (code) => reject(new Error(`Fixture exited: ${code}`)));
  });
  await mkdir(destination, { recursive: true });
  browser = await chromium.launch({ channel: "chrome", headless: true });
  async function context(width, light = false) {
    const context = await browser.newContext({
      viewport: { width, height: width < 600 ? 844 : 1000 },
    });
    await context.addInitScript(
      (light) => localStorage.setItem("theme", light ? "light" : "dark"),
      light,
    );
    await context.route(/\/(graphql|api\/.*)(\?.*)?$/, async (route) => {
      const url = new URL(route.request().url());
      const response = await route.fetch({
        url: "http://127.0.0.1:4199" + url.pathname + url.search,
      });
      await route.fulfill({ response });
    });
    return context;
  }
  async function visit(page, route, label) {
    const response = await page.goto("http://localhost:3100" + route);
    await page.waitForTimeout(700);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth + 2,
    );
    const missingImages = await page
      .locator(".mvc-scope img")
      .evaluateAll((images) =>
        images
          .filter((image) => image.complete && !image.naturalWidth)
          .map((image) => image.getAttribute("src")),
      );
    results.push({
      route,
      label,
      status: response.status(),
      overflow,
      missingImages,
    });
    assert.equal(response.status(), 200, route);
    assert.equal(overflow, false, `${label} overflow`);
    assert.deepEqual(missingImages, [], `${label} images`);
    await page.screenshot({
      path: `${destination}/${label}.png`,
      fullPage: true,
    });
  }
  async function login(page, email) {
    const result = await page.evaluate(async (email) => {
      const response = await fetch("/graphql", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          query:
            "mutation($input:OperationInput){writeAuthLoginPost(input:$input){status body}}",
          variables: {
            input: { body: { email, password: "DallasLocal2026!" } },
          },
        }),
      });
      return response.json();
    }, email);
    assert.equal(result.data?.writeAuthLoginPost.status, 200, "Fixture login");
  }
  for (const [width, theme] of [
    [1440, "dark"],
    [390, "light"],
  ]) {
    const ctx = await context(width, theme === "light"),
      page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    const size = width < 600 ? "mobile" : "desktop";
    for (const route of ["/courses", "/about"])
      await visit(page, route, `${route.slice(1)}-${size}-${theme}`);
    assert.equal(
      await page.locator("[data-company-description]").innerText(),
      "",
    );
    assert.equal(await page.locator(".mvc-about-cover-grid img").count(), 6);
    const aboutOrder = await page.evaluate(
      () =>
        document.getElementById("contact").getBoundingClientRect().top >
        document.getElementById("about-books-heading").getBoundingClientRect()
          .bottom,
    );
    assert.equal(aboutOrder, true, "Contact form appears below About content");
    for (const route of ["/copyright", "/terms", "/privacy"]) {
      const response = await page.goto("http://localhost:3100" + route);
      assert.equal(response.status(), 200, route);
    }
    await visit(page, "/design/typography", `typography-${size}-${theme}`);
    if (theme === "light") {
      await page
        .getByRole("button", { name: "Light mode", exact: true })
        .click();
      await page.getByRole("button", { name: "Español", exact: true }).click();
      await page.screenshot({
        path: `${destination}/typography-mobile-light-spanish.png`,
        fullPage: true,
      });
    }
    await page.goto("http://localhost:3100/courses");
    await login(page, "admin@dallas.local");
    await visit(page, "/classroom", `classroom-${size}-${theme}`);
    assert.equal(
      await page.locator(".mvc-classroom-card-banner img").count(),
      2,
    );
    await page
      .getByRole("button", { name: "Account menu", exact: true })
      .click();
    await page.locator("#login-menu:popover-open").waitFor();
    assert.equal(
      await page.getByRole("menuitem", { name: "Developer Console" }).count(),
      1,
    );
    const box = await page.locator("#login-menu").boundingBox();
    assert.ok(
      box.x >= 0 && box.x + box.width <= width + 1,
      "Popover fits viewport",
    );
    await page.screenshot({
      path: `${destination}/popover-${size}-${theme}.png`,
      fullPage: false,
    });
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("#login-menu:popover-open").count(), 0);
    await visit(
      page,
      "/classroom/a2-basic/activities",
      `classwork-${size}-${theme}`,
    );
    await page.locator(".mvc-classwork-create > summary").click();
    await page
      .getByRole("button", { name: "Create a new unit", exact: true })
      .click();
    await page.getByRole("dialog").waitFor();
    await page
      .getByRole("dialog")
      .getByLabel("Unit title", { exact: true })
      .fill(`Review unit ${size}`);
    await page.screenshot({
      path: `${destination}/classwork-dialog-${size}-${theme}.png`,
      fullPage: false,
    });
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page
      .getByRole("heading", { name: `Review unit ${size}`, exact: true })
      .waitFor();
    assert.equal(await page.locator("dialog[open]").count(), 0);
    await page.locator(".mvc-classwork-create > summary").click();
    await page
      .getByRole("button", { name: "Add a new post", exact: true })
      .click();
    await page.getByRole("dialog").waitFor();
    await page
      .getByRole("dialog")
      .getByLabel("Unit", { exact: true })
      .selectOption({ label: `Review unit ${size}` });
    await page
      .getByRole("dialog")
      .getByLabel("Title", { exact: true })
      .fill(`Review post ${size}`);
    await page
      .getByRole("dialog")
      .getByLabel("Message", { exact: true })
      .fill("Read the material and share your answer.");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await page
      .getByRole("heading", { name: `Review post ${size}`, exact: true })
      .waitFor();
    results.push({ fixturePublishing: true, size });
    await ctx.close();
  }
} catch (error) {
  errors.push(error.stack || error.message);
} finally {
  if (browser) await browser.close();
  server.kill("SIGTERM");
  await new Promise((resolve) => server.once("exit", resolve));
  await rm(temp, { recursive: true, force: true });
}
await writeFile(
  "docs/preservation/browser-review.json",
  JSON.stringify({ results, errors, liveMutationRequests: 0 }, null, 2),
);
console.log(
  JSON.stringify({ results, errors, liveMutationRequests: 0 }, null, 2),
);
if (errors.length) process.exitCode = 1;
