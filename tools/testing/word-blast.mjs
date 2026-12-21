import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { assertFixtureMode } from "./assert-fixture-mode.mjs";
import { wordBlastDeck } from "../../backend/src/models/games/word-blast/demo.model.ts";
import { Game } from "../../frontend/src/views/games/word-blast/game.ts";
import {
  Track,
  separation,
} from "../../frontend/src/views/games/word-blast/track.ts";

await assertFixtureMode();
const words = wordBlastDeck();
const game = new Game(words);
assert.equal(game.groups.length, 3);
assert.equal(game.beads.length, 18);
assert.equal(game.gaps.length, 3);
assert.equal(game.incoming, null);
assert.equal(game.ammo, "O");
assert.equal(game.next, "G");
game.fire(game.gaps[2], { x: 0, y: 0 });
const counts = new Set();
const desktop = new Track(1280, 720);
for (let i = 0; i < 42; i++) {
  game.step(1 / 60);
  assert.equal(game.incoming?.word.english, "sofa");
  assert(!game.gaps.some((b) => b.group === game.incoming));
  counts.add(
    desktop.layout(game, game.incoming).filter((b) => b.slot > 0.76).length,
  );
}
assert.deepEqual([...counts], [0, 1, 2, 3, 4]);
for (let i = 0; game.busy && i < 200; i++) game.step(1 / 60);
assert.equal(game.groups.at(-1).word.english, "sofa");
assert(!game.busy);
const start = game.travel;
for (let i = 0; i < 600; i++) game.step(1 / 60);
assert(Math.abs(game.travel - start - 10 * 0.142 * 1.5) < 1e-6);

// The brass edges extend 0.64 diameters to either side. Check that
// separate turns do not cross, including on a phone in landscape.
for (const [w, h] of [
  [1440, 900],
  [734, 955],
  [320, 568],
  [390, 844],
  [844, 390],
  [2560, 1080],
]) {
  const track = new Track(w, h);
  const d = track.length / game.cells;
  const points = Array.from({ length: 501 }, (_, i) => track.at(i / 500));
  for (const [i, p] of points.entries()) {
    assert(separation(p, track.center) > 0.59 * track.idol + 0.64 * d);
    assert(separation(p, track.next) > 0.17 * track.idol + 0.64 * d);
    for (let j = 0; j < i - 16; j++)
      assert(separation(p, points[j]) > 1.28 * d);
  }
}
// Exercise every direction, including the left and right hairpin turns.
for (const track of [desktop, new Track(390, 844)]) {
  const run = new Game(words);
  const [chair, fridge, bedroom] = run.groups;
  for (const [group, axis] of [
    [chair, "x"],
    [fridge, "y"],
    [bedroom, "x"],
  ]) {
    const loc = track.layout(run, group);
    assert(
      loc.every(
        (p, i) => i === 0 || p.position[axis] > loc[i - 1].position[axis],
      ),
    );
  }
  run.fire(null, { x: 0, y: 0 });
  const seen = new Set();
  for (let i = 0; i < 1200 && !run.finished; i++) {
    run.step(0.1);
    if (run.finished) break;
    for (const group of run.groups) {
      seen.add(group.word.english);
      const loc = track.layout(run, group);
      const a = loc[0].position,
        b = loc.at(-1).position;
      const axis = Math.abs(a.x - b.x) >= Math.abs(a.y - b.y) ? "x" : "y";
      assert(b[axis] > a[axis], group.word.english + " on " + axis);
      assert(
        loc.every(
          (p) =>
            p.bead.letter === group.word.english[p.bead.index].toUpperCase(),
        ),
      );
    }
  }
  assert.equal(seen.size, 14);
  assert.equal(run.phase, "lost");
}
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const errors = [];
const url = "http://localhost:3100/design/word-blast";
async function open(width, height, touch = false) {
  const p = await browser.newPage({
    viewport: { width, height },
    hasTouch: touch,
  });
  p.setDefaultTimeout(10000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(url);
  await p.locator("[data-gap]").first().waitFor();
  await p.waitForFunction(
    () => document.querySelector("[data-gap]")?.style.transform,
  );
  return p;
}
const btn = (p, name) => p.getByRole("button", { name, exact: true });
const ready = async (p) =>
  p.locator('[aria-label="Tablero de canicas"][aria-busy=false]').waitFor();
async function shoot(p, i, touch = false) {
  const gap = p.locator("[data-gap]").nth(i);
  const box = await gap.boundingBox();
  assert(box);
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  if (touch) await p.touchscreen.tap(x, y);
  else await p.mouse.click(x, y);
  await p
    .locator('[aria-label="Tablero de canicas"][aria-busy=true]')
    .waitFor();
  await ready(p);
}
async function current(p) {
  return (
    await p.locator('[aria-label^="Letra actual"]').getAttribute("aria-label")
  )
    .split(" ")
    .pop();
}
try {
  const p = await open(1330, 810);
  assert.equal(await p.locator("[data-gap]").count(), 3);
  const bottom = await p.locator("[data-gap]").first().boundingBox();
  assert(bottom.y > p.viewportSize().height * 0.68);
  await p.getByText("Velocidad 1.5×", { exact: true }).waitFor();
  assert.equal(await p.getByText(/Ronda/i).count(), 0);
  await btn(p, "Cómo jugar").click();
  await p.getByRole("dialog").waitFor();
  await btn(p, "Continuar").click();
  await btn(p, "Silenciar").click();
  await btn(p, "Activar sonido").click();
  assert.equal(await current(p), "O");
  await btn(p, "Cambiar a G").click();
  assert.equal(await current(p), "G");
  await btn(p, "Cambiar a O").click();
  await btn(p, "Pista").click();
  assert.equal(await btn(p, "Pista").getAttribute("data-active"), "true");
  await p.mouse.move(0, 0);
  for (let i = 0; i < 3; i++) await p.keyboard.press("ArrowRight");
  await p.getByText("BEDR_OM", { exact: true }).waitFor();
  await p.keyboard.press("Enter");
  await p.getByText(/bedroom · dormitorio/).waitFor();
  await ready(p);
  assert.equal(await current(p), "G");
  await btn(p, "Retroceder").click();
  await ready(p);
  await btn(p, "Congelar").click();
  assert.equal(await btn(p, "Congelar").getAttribute("data-active"), "true");
  await p.keyboard.press("Escape");
  assert.equal(await p.locator("dialog").getByText(/Ronda/i).count(), 0);
  await btn(p, "Continuar").click();
  for (let shot = 2; shot <= 18; shot++) {
    const ammo = await current(p);
    const labels = await p
      .locator("[data-gap]")
      .evaluateAll((buttons) => buttons.map((b) => b.ariaLabel));
    assert(labels.length > 0 && labels.length <= 19 - shot);
    const i = labels.findIndex((label) => {
      const [mask, position] = label.split(", posición ");
      const word = words.find((w) =>
        new RegExp("^" + mask.replaceAll("_", ".") + "$", "i").test(w.english),
      );
      return word.english[Number(position) - 1].toUpperCase() === ammo;
    });
    assert(i >= 0, ammo + " missing in " + labels);
    console.log("Playing", shot, ammo, labels[i]);
    await shoot(p, i);
  }
  await p.getByText("¡Templo a salvo!").waitFor();
  assert.equal(await p.locator('dialog [aria-label^="Escuchar "]').count(), 14);
  await p.locator("dialog").getByText("6000", { exact: true }).waitFor();
  await btn(p, "Escuchar bedroom").click();
  await btn(p, "Jugar otra vez").click();
  await p.locator("[data-gap]").nth(2).waitFor();
  assert.equal(await p.locator("[data-gap]").count(), 3);
  await p.close();

  const phone = await open(390, 844, true);
  await shoot(phone, 2, true);
  assert.equal(await current(phone), "G");
  await btn(phone, "Pausar partida").tap();
  await btn(phone, "Reiniciar").tap();
  await phone.locator("[data-gap]").nth(2).waitFor();
  assert.equal(await current(phone), "O");
  // A miss must keep the O. Complete the lower word by touch after two hits.
  await shoot(phone, 0, true);
  assert.equal(await current(phone), "O");
  await shoot(phone, 2, true);
  await shoot(phone, 1, true);
  assert.equal(await current(phone), "A");
  await Promise.all([
    phone.getByText(/chair · silla/).waitFor(),
    shoot(phone, 0, true),
  ]);
  await btn(phone, "Pausar partida").tap();
  await btn(phone, "Reiniciar").tap();
  await phone.locator("[data-gap]").nth(2).waitFor();
  assert.equal(await phone.locator("[data-gap]").count(), 3);
  await phone.close();
  assert.deepEqual(errors, []);
  console.log("Word Blast verified on desktop and touch.");
} finally {
  await browser.close();
}
