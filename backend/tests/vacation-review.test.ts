import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { begin, advance, pending } from "../../shared/activities/speaking";
import { introductions } from "../../shared/activities/introductions";
import profiles from "../src/models/activities/vacation/profiles.json";
import {
  assignRole,
  roleScenario,
} from "../src/models/activities/vacation/activity";

const vacation = introductions(roleScenario(profiles[0]));
const play = (...answers: string[]) =>
  answers.reduce(
    (attempt, answer) => advance(vacation, attempt, answer),
    begin(),
  );

test("Eight details in seven turns, including short answers and reciprocal questions", () => {
  const intro = play("I'm Alex.", "I'm great, thank you. And you?");
  assert.deepEqual(intro.prompts, ["fine", "origin"]);
  const midway = advance(
    vacation,
    intro,
    "I'm from Perú, but I live in Canada.",
  );
  assert.equal(midway.answers.home, "sentence");
  assert.equal(pending(vacation, midway)?.id, "nationality");
  assert.equal(midway.answers.nationality, undefined);
  const end = play(
    "Alex Rivera",
    "Great",
    "I'm from Peru and I live in Canada",
    "I'm Peruvian",
    "Toronto",
    "I'm a teacher.",
    "Four one six, triple five, oh one four two.",
  );
  assert.equal(Object.keys(end.answers).length, 8);
  assert.equal(end.answers.city, "short");
  assert.equal(end.answers.phone, "short");
  assert.deepEqual(end.prompts, ["bye"]);
  assert.equal(pending(vacation, end), undefined);
  assert.deepEqual(begin().answers, {});
});

test("Don't award for wrong roles, negations, swapped countries, or fabricated digits", () => {
  assert.deepEqual(play("I am not Alex.").answers, {});
  assert.deepEqual(play("Is your name Alex?").answers, {});
  const swapped = play("Alex", "Great", "I live in Peru but I'm from Canada.");
  assert.equal(swapped.answers.origin, undefined);
  assert.equal(swapped.answers.home, undefined);
  assert.equal(swapped.retry, true);
  assert.equal(
    play("My phone number is 416-555-0143").answers.phone,
    undefined,
  );
  assert.equal(
    play("My phone number is 416-555-0142").answers.phone,
    "sentence",
  );
});

test("Recognition gaps and repeat requests don't consume attempts. Missing facts can be recovered", () => {
  const start = play("Hello", "Pardon?", "", "", "Yes");
  assert.equal(start.retry, false);
  assert.deepEqual(start.answers, {});
  assert.deepEqual(play("Could you repeat that?").prompts, ["again", "name"]);
  const incomplete = play("Daniel", "Max");
  assert.equal(incomplete.answers.name, "unconfirmed");
  const corrected = advance(vacation, incomplete, "I'm Alex and I'm great.");
  assert.equal(corrected.answers.name, "sentence");
  assert.equal(pending(vacation, corrected)?.id, "origin");
  assert.equal(
    advance(vacation, begin(), "I couldn't hear you.", "repeat").retry,
    false,
  );
});

test("Volunteered details count only when stated, and each prompt has both recordings", () => {
  const attempt = play(
    "I'm Alex and I'm from Peru. I live in Toronto, Canada.",
  );
  assert.equal(attempt.answers.city, "sentence");
  assert.equal(attempt.answers.home, "sentence");
  assert.equal(attempt.answers.nationality, undefined);
  for (const goal of vacation.goals) {
    assert.ok(vacation.lines[goal.id]);
    assert.ok(vacation.lines[goal.id + "Again"]);
  }
  for (const id of Object.keys(vacation.lines)) {
    for (const voice of ["warm", "bright"]) {
      const url = new URL(
        "../../frontend/public/assets/vacation/" + voice + "/" + id + ".mp3",
        import.meta.url,
      );
      assert.ok(existsSync(url), url.pathname);
    }
  }
});

test("All ID groups draw only eligible roles", () => {
  for (const group of ["male", "female", "any"] as const) {
    const pool = profiles.filter((p) => group === "any" || p.gender === group);
    for (let i = 0; i < 10; i++) {
      const role = assignRole(group);
      assert.ok(pool.some((p) => p.id === role.profile.id));
    }
  }
});

test("All four ID cards and an edited card drive both the answer rules and the review", () => {
  const edited = {
    ...profiles[0],
    name: "Ana Silva",
    mood: "Happy",
    origin: "Portugal",
    home: "England",
    nationality: "Portuguese",
    city: "London",
    job: "Artist",
    phone: "020 7946 0100",
  };
  for (const person of [...profiles, edited]) {
    const scenario = roleScenario(person);
    const activity = introductions(scenario);
    const ids = scenario.brief.objectives.flatMap((o) => o.goals);
    assert.deepEqual(ids.sort(), activity.goals.map((g) => g.id).sort());
    let progress = begin();
    for (const goal of activity.goals) {
      assert.equal(goal.value, person[goal.id as keyof typeof person]);
      const reply = goal.example.replace("the USA", "the United States");
      progress = advance(activity, progress, reply);
      assert.equal(progress.answers[goal.id], "sentence", reply);
    }
    assert.deepEqual(progress.prompts, ["bye"]);
    if (person !== profiles[0]) {
      assert.deepEqual(
        advance(activity, begin(), "I'm Alex. My number is 416 555 0142.")
          .answers,
        {},
      );
    }
  }
});

test("Briefing controls which details are assessed, without changing the speech model", () => {
  const { brief } = roleScenario(profiles[0]);
  const first = brief.objectives[0];
  const edited = roleScenario(profiles[0], { ...brief, objectives: [first] });
  assert.deepEqual(
    edited.goals.map((g) => g.id),
    first.goals,
  );
  assert.throws(() =>
    roleScenario(profiles[0], { ...brief, objectives: [first, first] }),
  );
});
