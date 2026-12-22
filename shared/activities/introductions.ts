import type { Activity, Goal } from "./speaking";

// Only the authored scenario crosses the wire. Attempts stay in the browser.
export type Scenario = {
  lines: { id: string; text: string }[];
  goals: {
    id: string;
    label: string;
    value: string;
    example: string;
    fact: string | null;
    sentence: string | null;
    fragment: string | null;
  }[];
};

const digits: Record<string, string> = {
  zero: "0",
  oh: "0",
  o: "0",
  one: "1",
  two: "2",
  three: "3",
  four: "4",
  five: "5",
  six: "6",
  seven: "7",
  eight: "8",
  nine: "9",
};
function phone(text: string, expected: string) {
  const tokens =
    text.match(
      /\b(?:double|triple|zero|oh|o|one|two|three|four|five|six|seven|eight|nine|\d+)\b/g,
    ) ?? [];
  let repeats = 1,
    number = "";
  for (const token of tokens) {
    if (token === "double" || token === "triple")
      repeats = token === "double" ? 2 : 3;
    else {
      number += (digits[token] ?? token).repeat(repeats);
      repeats = 1;
    }
  }
  const plain = expected.replace(/\D/g, "");
  return number === plain || number === "1" + plain;
}

// Require a matching fact and its context for details volunteered out of order.
// A short answer to the current question earns the same credit as a sentence.
function field(
  id: string,
  label: string,
  value: string,
  example: string,
  fact: RegExp,
  sentence: RegExp,
  fragment?: RegExp,
): Goal {
  return {
    id,
    label,
    value,
    example,
    match(text, prompted) {
      for (const clause of text.split(
        /\b(?:but|and|also|actually|then|so)\b/,
      )) {
        if (/\b(?:not|never|isnt|dont|arent|no longer)\b/.test(clause))
          continue;
        if (!fact.test(clause)) continue;
        if (
          /\b(?:she|he|they|your|you are|are you|do you)\b/.test(clause) &&
          !/\b(?:i|im|my)\b/.test(clause)
        )
          continue;
        if (
          id === "origin" &&
          /\b(?:live|living|stay|based) in\b/.test(clause) &&
          !clause.includes("from")
        )
          continue;
        if (
          id === "home" &&
          /\b(?:from|born in)\b/.test(clause) &&
          !clause.includes("live")
        )
          continue;
        if (sentence.test(clause)) return "sentence";
        if (
          (prompted &&
            !/\b(?:are you|is your|do you|she|he|they)\b/.test(clause)) ||
          fragment?.test(clause)
        )
          return "short";
      }
    },
  };
}

export function introductions(scenario: Scenario): Activity {
  const goals = scenario.goals.map((g): Goal => {
    if (g.id === "phone")
      return {
        ...g,
        match(text) {
          if (phone(text, g.value) && !/\bnot\b/.test(text))
            return /\b(?:number is|my phone is|its|you can call me)\b/.test(
              text,
            )
              ? "sentence"
              : "short";
        },
      };
    if (!g.fact || !g.sentence) throw Error("Missing speaking goal");
    return field(
      g.id,
      g.label,
      g.value,
      g.example,
      new RegExp(g.fact),
      new RegExp(g.sentence),
      g.fragment ? new RegExp(g.fragment) : undefined,
    );
  });
  return {
    goals,
    lines: Object.fromEntries(scenario.lines.map(({ id, text }) => [id, text])),
    normalize(raw) {
      return raw
        .toLowerCase()
        .normalize("NFD")
        .replace(/\p{Mark}/gu, "")
        .replace(/['’]/g, "")
        .replace(/\bmy names\b/g, "my name is")
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
    },
    response(text, current, intent) {
      if (
        /\b(?:say that again|you repeat|please repeat|repeat that|pardon|say it again)\b/.test(
          text,
        ) ||
        (intent === "repeat" &&
          /\b(?:again|repeat|sorry|catch|understand|hear|pardon|what|get that|once more|come again)\b/.test(
            text,
          ))
      )
        return ["again"];
      if (current === "name" && /^(?:yes|yeah|i am|yep)(?: i am)?$/.test(text))
        return ["yes"];
      if (
        current === "name" &&
        /^(?:hello|hi|hey|good (?:morning|evening))\b/.test(text) &&
        !goals[0].match(text, true) &&
        (text.split(" ").length <= 2 || intent === "greeting")
      )
        return ["greeting"];
      if (/\bhow (?:are you|do you feel)\b/.test(text)) return ["fine"];
      if (
        /\byou(?:r)?\b/.test(text) &&
        (intent === "question" ||
          /\b(?:what|where|which|and you|about you|are you)\b/.test(text))
      ) {
        if (/\b(?:vacation|holiday)\b/.test(text)) return ["vacation"];
        if (/\byour (?:phone|number)\b/.test(text)) return ["askPhone"];
        if (/\byour name\b/.test(text)) return ["askName"];
        if (/\b(?:job|you do|work)\b/.test(text)) return ["askJob"];
        if (/\byou from\b/.test(text)) return ["askOrigin"];
        if (/\byour nationality\b/.test(text)) return ["askNationality"];
        if (/\byou live\b/.test(text))
          return [text.includes("city") ? "askCity" : "askHome"];
        const answers: Record<string, string> = {
          name: "askName",
          mood: "fine",
          origin: "askOrigin",
          home: "askHome",
          nationality: "askNationality",
          city: "askCity",
          job: "askJob",
          phone: "askPhone",
        };
        if (
          (intent === "question" && !text.endsWith("thank you")) ||
          /\b(?:and you|about you)\b/.test(text)
        )
          return [answers[current]];
      }
      return [];
    },
  };
}
