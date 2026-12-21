// Run against an isolated frontend/backend pair, as in game-round-flow.mjs.
import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { assertFixtureMode } from "./assert-fixture-mode.mjs";
await assertFixtureMode();
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const url = "http://localhost:3100/design/meteor-defense";
const errors = [];
try {
  for (const mode of ["en", "es"]) {
    const mobile = mode === "es";
    const page = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      colorScheme: mobile ? "dark" : "light",
      hasTouch: mobile,
    });
    page.setDefaultTimeout(6500);
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });
    const data = page.waitForResponse(
      (res) =>
        res.url().endsWith("/graphql") &&
        res.request().postData()?.includes("MeteorDefenseDemo"),
    );
    await page.goto(url + "?mode=" + mode);
    const deck = (await (await data).json()).data.meteorDefenseDemo;
    const targets = page.locator("[data-lane]");
    const button = (name) => page.getByRole("button", { name, exact: true });
    const input = page.getByRole("textbox");
    await targets.first().waitFor();
    const count = mobile ? 3 : 4;
    const words = deck[0].slice(0, count);
    const english = words.map((w) => w.english);
    const spanish = words.map((w) => w.spanish);
    assert.deepEqual(
      await targets.allTextContents(),
      mobile ? spanish : english,
    );
    await button(mobile ? "Inglés" : "Español").click();
    assert.deepEqual(
      await targets.allTextContents(),
      mobile ? english : spanish,
    );
    await button(mobile ? "Español" : "Inglés").click();
    await button("Cómo jugar").click();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "hidden" });
    await button("Silenciar").click();
    await button("Activar sonido").click();
    if (mobile) {
      await button("Mostrar una letra").tap();
      assert.equal(
        await targets.filter({ has: page.locator("span[lang=en]") }).count(),
        1,
      );
    }
    const answer = english[0].toLowerCase();
    await page.keyboard.type(answer[0]);
    await page.keyboard.type("z" === answer[1] ? "x" : "z");
    assert.equal(await input.inputValue(), answer[0]);
    assert.equal(await targets.first().getAttribute("data-active"), "true");
    await page.keyboard.press("Backspace");
    assert.equal(await input.inputValue(), "");
    await button("Pausar partida").click();
    await page.keyboard.type(answer);
    await button("Continuar").click();
    assert.equal(await targets.count(), count);
    if (mobile) await input.fill(answer);
    else await page.keyboard.type(answer);
    await page.getByText("000100", { exact: true }).waitFor();
    assert.equal(await input.inputValue(), "");
    await page.keyboard.type(english[1]);
    await page.keyboard.type(english[2]);
    await page.getByText("000400", { exact: true }).waitFor();
    await page.keyboard.press("Escape");
    await button("Reiniciar").click();
    await page.getByText("000000", { exact: true }).waitFor();
    await page.getByLabel("3 vidas").waitFor();
    assert.equal(await targets.count(), count);
    await page.close();
    console.log("Gameplay passed:", mode);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
