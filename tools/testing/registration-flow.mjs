import { assertFixtureMode } from "./assert-fixture-mode.mjs";
await assertFixtureMode();
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { DatabaseSync } from "node:sqlite";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } }),
  email = `registration-check-${Date.now()}@dallas.local`,
  errors = [];
page.on("pageerror", (error) => errors.push(error.message));
try {
  await page.goto("http://localhost:3100");
  await page
    .getByRole("button", { name: "Iniciar sesión", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "New here? Create an account" })
    .or(page.getByRole("button", { name: "¿No tienes cuenta? Regístrate" }))
    .click();
  await page.locator("input[name=name]").fill("Migration Reviewer");
  await page.locator("input[name=username]").fill("review-" + Date.now());
  await page.locator("input[name=email]").fill(email);
  await page.locator("input[name=password]").fill("DallasLocal2026!");
  await page.locator("input[name=confirm]").fill("DallasLocal2026!");
  await page.getByRole("button", { name: "Crear cuenta", exact: true }).click();
  await page.waitForURL("**/onboarding");
  await page.locator("input[name=dateOfBirth]").fill("2000-01-01");
  await page
    .getByRole("button", { name: /Continue|Continuar/, exact: true })
    .click();
  await page.locator("select[name=studyDuration]").selectOption("1–2 years");
  await page.locator("input[name=learnedWhere]").fill("Local migration test");
  await page.locator("select[name=englishLevel]").selectOption("B2");
  await page.locator("input[name=skills][value=Reading]").check();
  await page
    .getByRole("button", { name: /Continue|Continuar/, exact: true })
    .click();
  await page.locator("input[name=acceptedTerms]").check();
  await page
    .getByRole("button", {
      name: /Save learner profile|Guardar perfil de aprendizaje/,
      exact: true,
    })
    .click();
  await page.waitForURL("**/games");
  await page.goto("http://localhost:3100");
  await page
    .getByRole("heading", { level: 1 })
    .filter({ hasText: "Welcome back, Migration" })
    .waitFor();
  await page.goto("http://localhost:3100/books");
  await page
    .getByText(/No books|no books|No hay libros|no tienes libros/i)
    .first()
    .waitFor({ timeout: 5000 });
  assert.deepEqual(errors, []);
  console.log(
    "Registration → first-login profile → personalized home → empty Visitor library: passed.",
  );
} finally {
  await browser.close();
  const db = new DatabaseSync("backend/.local/dallas-v5.sqlite");
  db.exec("PRAGMA foreign_keys=ON");
  const user = db.prepare("SELECT id FROM users WHERE email=?").get(email);
  if (user) {
    db.prepare("DELETE FROM sessions WHERE user_id=?").run(user.id);
    db.prepare("DELETE FROM users WHERE id=?").run(user.id);
  }
  db.close();
}
