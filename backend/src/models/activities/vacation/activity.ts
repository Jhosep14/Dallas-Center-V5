import { randomInt } from "node:crypto";
import type { Scenario } from "../../../../../shared/activities/introductions";
import {
  fields,
  type Brief,
  type Detail,
  type Profile,
  type RolePlay,
  type RoleGroup,
} from "../../../../../shared/activities/role-play";
import lines from "./lines.json";
import briefing from "./briefing.json";
import profiles from "./profiles.json";

// Gender here only describes a fictional role. The account is never modified.
export function assignRole(group: RoleGroup = "any") {
  const eligible = profiles.filter(
    (p) => group === "any" || p.gender === group,
  );
  if (!eligible.length)
    throw new Error("No matching role-play cards available.");
  return roleScenario(eligible[randomInt(eligible.length)]);
}

// Keep the eight answer slots in Sophie’s existing prompt order. The ID is
// the single source for the role’s display values and accepted facts.
function literal(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Mark}/gu, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function roleScenario(
  person: Profile,
  brief: Brief = briefing,
): RolePlay {
  const [first, ...rest] = literal(person.name).split(" ");
  const name = first + (rest.length ? "(?: " + rest.join(" ") + ")?" : "");
  const home =
    person.home === "USA"
      ? "(?:(?:the )?(?:united states(?: of america)?|u ?s ?a|u ?s)|america)"
      : literal(person.home);
  const mood = literal(person.mood);
  const from = literal(person.origin);
  const nation = literal(person.nationality);
  const city = literal(person.city);
  const job = literal(person.job);
  const article = /^[aeiou]/.test(job) ? "an" : "a";
  const goals: Scenario["goals"] = [];
  const add = (
    key: Detail,
    example: string,
    fact: string,
    sentence: string,
    fragment?: string,
  ) => {
    const pattern = (expr: string) => (expr ? "\\b(?:" + expr + ")\\b" : null);
    goals.push({
      id: key,
      label: fields[key],
      value: person[key],
      example,
      fact: pattern(fact),
      sentence: pattern(sentence),
      fragment: pattern(fragment || ""),
    });
  };
  add(
    "name",
    "My name is " + person.name + ".",
    name,
    "(?:my name is|im|i am|this is|call me|its) " + name,
  );
  add(
    "mood",
    "I'm " + mood + ".",
    mood,
    "(?:im|i am|i feel|im feeling|i am feeling|im doing|i am doing) (?:really |very |pretty )?" +
      mood,
  );
  add(
    "origin",
    "I'm from " + person.origin + ".",
    from,
    "(?:(?:im|i am|i come|i am originally|im originally) from|i was born in|my home country is) " +
      from,
    "from " + from,
  );
  add(
    "home",
    "I live in " + (person.home === "USA" ? "the USA" : person.home) + ".",
    home,
    "(?:i (?:now )?live|im living|i am living|i stay|im based) in (?:" +
      city +
      " )?" +
      home,
    "(?:live|living|based) in (?:" + city + " )?" + home,
  );
  add(
    "nationality",
    "I'm " + person.nationality + ".",
    nation,
    "(?:im|i am|my nationality is) " + nation,
  );
  add(
    "city",
    "I live in " + person.city + ".",
    city,
    "(?:i (?:now )?live in|im living in|my city is|im based in|i stay in) " +
      city,
    "in " + city,
  );
  add(
    "job",
    "I'm " + article + " " + job + ".",
    job === "teacher" ? "teacher|i teach" : job,
    "(?:im|i am|i work as) an? (?:\\w+ )?" + job,
  );
  add("phone", "My number is " + person.phone + ".", "", "");
  const ids = brief.objectives.flatMap((o) => o.goals);
  if (
    new Set(ids).size !== ids.length ||
    ids.some((id) => !goals.some((g) => g.id === id)) ||
    !ids.includes("name")
  ) {
    throw Error(
      "Choose each speaking detail once and include a name in an introduction.",
    );
  }
  return {
    profile: person,
    brief,
    lines: Object.entries(lines).map(([id, text]) => ({ id, text })),
    goals: goals.filter((g) => ids.includes(g.id)),
  };
}
