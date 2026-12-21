import travel from "./travel-scores.json" with { type: "json" };

export const TRAVEL_SCORING_TOPIC = travel.topicId;

function tokenize(text) {
  return text.normalize("NFKC").toLowerCase().replaceAll("’", "'").match(/[\p{L}\p{M}\p{N}]+(?:'[\p{L}\p{M}\p{N}]+)*/gu) ?? [];
}

const byForm = new Map();
const emptyForms = new Map();
let longestForm = 1;
for (const entry of travel.entries) {
  for (const form of [entry.word, ...entry.aliases]) {
    const tokens = tokenize(form);
    byForm.set(tokens.join(" "), entry);
    longestForm = Math.max(longestForm, tokens.length);
  }
}

function tokenGroups(text) {
  // A phrase cannot span a transcript punctuation boundary.
  return text.normalize("NFKC").split(/[^\p{L}\p{M}\p{N}'’ \t\-‐]+/u).map(tokenize);
}

function* matchTravelTerms(text, extra, feedback, forms) {
  for (const tokens of tokenGroups(text)) {
    const whole = tokens.length <= 3 ? tokens.join(" ") : "";
    const wholeStatus = extra?.get(whole)?.status;
    if (wholeStatus === "off-topic" && eligibleForm(tokens)) {
      yield { spoken: whole, status: wholeStatus };
      continue;
    }
    for (let index = 0; index < tokens.length; index += 1) {
      let matched = false;
      for (let length = Math.min(Math.max(extra ? 3 : 1, forms.size ? longestForm : 1), tokens.length - index); length > 0; length -= 1) {
        const spoken = tokens.slice(index, index + length).join(" ");
        const decision = extra?.get(spoken);
        const entry = forms.get(spoken) ?? (decision?.status === "accepted" ? decision.entry : undefined);
        if (entry) {
          yield { spoken, entry };
          index += length - 1;
          matched = true;
          break;
        }
      }
      if (matched) continue;
      if (feedback) {
        const spoken = tokens[index];
        if (eligibleForm([spoken])) yield { spoken, entry: null };
        continue;
      }
      if (!extra) continue;
      // A short, independent segment can be displayed as one answer. For
      // longer segments, avoid displaying overlapping speculative phrases.
      const spoken = index === 0 && wholeStatus === "unchecked"
        && !tokens.some((word) => forms.has(word) || extra.get(word)?.status === "accepted") ? whole : tokens[index];
      if (!eligibleForm(spoken.split(" "))) continue;
      const decision = extra.get(spoken);
      if (decision?.status === "off-topic" || decision?.status === "unchecked") yield { spoken, status: decision.status };
      if (spoken === whole) index += tokens.length - 1;
    }
  }
}

export function travelTerms(text) {
  return Array.from(matchTravelTerms(text, undefined, false, byForm), ({ entry }) => entry.word);
}

const excluded = new Set("a an the this that these those my your his her its our their i you he she it we they me us him them what which who whose where when why how and or but if of to from in on under over by at with for as than toward towards thus is am are was were be been being do does did have has had can could will would shall should may might must no not yes um uh erm er hmm".split(" "));
const phraseConnectors = new Set(["of", "the", "to", "in", "on", "and"]);

function eligibleForm(words) {
  return words.length <= 3 && words.join(" ").length >= 2 && words.join(" ").length <= 48
    && words.every((word, index) => /^[a-z][a-z']*$/.test(word)
      && (!excluded.has(word) || (index > 0 && index < words.length - 1 && phraseConnectors.has(word))));
}

export function travelFeedbackTerms(text, topicId = TRAVEL_SCORING_TOPIC) {
  return Array.from(matchTravelTerms(text, undefined, true, topicId === TRAVEL_SCORING_TOPIC ? byForm : emptyForms), ({ entry, spoken }) => entry?.word ?? spoken);
}

export function travelFeedbackShard(word, topicId = TRAVEL_SCORING_TOPIC) {
  if (topicId === TRAVEL_SCORING_TOPIC && byForm.has(word)) return null;
  return travelLexiconShard(word);
}

export function travelLexiconShard(word) {
  let hash = 0;
  for (const character of word) hash = (hash * 31 + character.charCodeAt(0)) % 128;
  return hash;
}

export function travelCandidateForms(segments, topicId = TRAVEL_SCORING_TOPIC) {
  const mapped = topicId === TRAVEL_SCORING_TOPIC ? byForm : emptyForms;
  const direct = new Set();
  const singles = new Set();
  const phrases = new Set();
  for (const { text } of segments) {
    for (const tokens of tokenGroups(text)) {
      if (eligibleForm(tokens) && !mapped.has(tokens.join(" "))) direct.add(tokens.join(" "));
      for (let index = 0; index < tokens.length; index += 1) {
        const mappedPair = index + 1 < tokens.length && mapped.has(tokens.slice(index, index + 2).join(" "));
        for (let length = Math.min(3, tokens.length - index); length > (mappedPair ? 2 : 0); length -= 1) {
          const words = tokens.slice(index, index + length);
          if (!eligibleForm(words)) continue;
          const form = words.join(" ");
          if (!mapped.has(form)) (length === 1 ? singles : phrases).add(form);
        }
        if (mappedPair) index += 1;
      }
    }
  }
  return [...new Set([...direct, ...singles, ...phrases])].slice(0, 128);
}

export function scoreTravelRound(segments, extra, topicId = TRAVEL_SCORING_TOPIC, version = travel.version) {
  const forms = topicId === TRAVEL_SCORING_TOPIC ? byForm : emptyForms;
  const heard = new Set();
  const accepted = new Set();
  const rows = [];
  let places = 0;
  let milliPoints = 0;

  for (const segment of segments) {
    for (const { spoken, entry, status } of matchTravelTerms(segment.text, extra, false, forms)) {
      if (heard.has(spoken)) continue;
      heard.add(spoken);

      if (!entry) {
        rows.push({ spoken, status, entry: null, milliPoints: 0 });
      } else if (accepted.has(entry.word)) {
        rows.push({ spoken, status: "duplicate", entry, milliPoints: 0 });
      } else if (entry.place && places >= travel.maxPlacesPerRound) {
        rows.push({ spoken, status: "place-limit", entry, milliPoints: 0 });
      } else {
        accepted.add(entry.word);
        if (entry.place) places += 1;
        milliPoints += entry.milliPoints;
        rows.push({ spoken, status: "accepted", entry, milliPoints: entry.milliPoints });
      }
    }
  }

  return { version, count: accepted.size, milliPoints, rows };
}
