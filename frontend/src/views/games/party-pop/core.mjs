export const PARTY_POP_MINIMUM_LEVEL = "B1";
export const BANDS = Object.freeze([
  { id: "pre-intermediate", name: "Pre-intermediate", unlock: PARTY_POP_MINIMUM_LEVEL, count: 110 },
  { id: "intermediate", name: "Intermediate", unlock: "B2", count: 85 },
  { id: "advanced", name: "Advanced", unlock: "C1", count: 18 },
]);
export const PAIR_REPETITIONS = 3;
export const PAIRS_PER_SET = 6;
export const WORDS_PER_WAVE = PAIRS_PER_SET * 2;

const LEVELS = ["A1", "A1+", "A2", "A2+", "B1", "B1+", "B2", "B2+", "C1", "C1+", "C2", "C2+"];
export const normalize = (word) => word.trim().toLowerCase().replace(/\s+/g, " ");
export function canPlay(bandId, level, { developer = false, preview = false } = {}) {
  const band = BANDS.find((item) => item.id === bandId);
  if (!band) return false;
  if (preview || (developer && band.id !== "advanced")) return true;
  return LEVELS.includes(level) && LEVELS.indexOf(level) >= LEVELS.indexOf(band.unlock);
}

function randomGenerator(seed) {
  let state = seed >>> 0;
  return () => {
    state += 0x6D2B79F5;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value ^= value + Math.imul(value ^ (value >>> 7), 61 | value);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

function balloonInstance(id, repetition) {
  return repetition === 0 ? id : `${id}-${repetition + 1}`;
}

/** Build a small round from the source bank. Full source evidence stays in the bank. */
export function buildRound(bank, index, seed = 1) {
  const set = bank.sets[index];
  if (!set || set.opposites.length !== 3 || set.related.length !== 3) throw new Error("Invalid Party Pop set.");
  const random = randomGenerator(seed);
  const allPairs = [...bank.pairs.opposites, ...bank.pairs.related];
  const lookup = new Map(allPairs.map((pair) => [pair.id, pair]));
  const balloons = [];
  const pairs = [];
  for (const group of ["opposites", "related"]) {
    for (const id of set[group]) {
      const pair = lookup.get(id);
      if (!pair || pair.group !== group) throw new Error("Missing source pair.");
      const words = [pair.left, pair.right];
      const ids = words.map((word) => {
        const balloonId = `b${balloons.length}`;
        balloons.push({ id: balloonId, word: word.word, normalized: normalize(word.word),
          color: group === "opposites" ? "pink" : "blue", group,
          topic: pair.topics[0] ?? "Adjectives", sourcePairId: id,
          wordId: word.word_id, proposalId: word.proposal_id, status: word.status });
        return balloonId;
      });
      pairs.push({ id, group, relation: pair.relation_type, words: words.map((word) => word.word),
        balloonIds: ids, topic: pair.topics[0] ?? "Adjectives", note: pair.sense_notes[0] ?? "" });
    }
  }
  if (new Set(balloons.map((item) => item.normalized)).size !== PAIRS_PER_SET * 2) {
    throw new Error("A set must contain 12 different words.");
  }
  // Curated alternative matches are allowed only within the intended group and topic.
  const edges = pairs.map((pair) => ({ a: pair.balloonIds[0], b: pair.balloonIds[1], pairId: pair.id, group: pair.group }));
  for (const pair of allPairs) {
    const a = balloons.find((item) => item.normalized === normalize(pair.left.word) && item.group === pair.group);
    const b = balloons.find((item) => item.normalized === normalize(pair.right.word) && item.group === pair.group);
    if (a && b && a.color === b.color && pair.topics.includes(a.topic) && pair.topics.includes(b.topic)
      && !edges.some((edge) => [edge.a, edge.b].includes(a.id) && [edge.a, edge.b].includes(b.id))) {
      edges.push({ a: a.id, b: b.id, pairId: pair.id, group: pair.group });
    }
  }
  const repetitions = Array.from({ length: PAIR_REPETITIONS }, (_, index) => index);
  const instances = repetitions.flatMap((repetition) => balloons.map((balloon) => ({
    ...balloon, id: balloonInstance(balloon.id, repetition),
  })));
  const spawnOrder = [];
  for (const repetition of repetitions) {
    const queue = shuffle([...pairs], random);
    const ids = (pair) => pair.balloonIds.map((id) => balloonInstance(id, repetition));
    if (repetition === 0) {
      for (const group of ["opposites", "related"]) {
        const partners = queue.filter((pair) => pair.group === group).map((pair) => shuffle(ids(pair), random));
        spawnOrder.push(...partners.map(([first]) => first), ...partners.map(([, second]) => second));
      }
    } else {
      const firstBurst = [];
      const secondBurst = [];
      for (const group of ["opposites", "related"]) {
        // Give each burst one complete pair and one word from the pair shared across bursts.
        const [early, late, split] = queue.filter((pair) => pair.group === group);
        const [first, second] = shuffle(ids(split), random);
        firstBurst.push(...ids(early), first);
        secondBurst.push(...ids(late), second);
      }
      spawnOrder.push(...shuffle(firstBurst, random), ...shuffle(secondBurst, random));
    }
  }
  // An older balloon can match a newer copy of its partner.
  const repeatedEdges = edges.flatMap((edge) => repetitions.flatMap((left) => repetitions.map((right) => ({
    ...edge, a: balloonInstance(edge.a, left), b: balloonInstance(edge.b, right),
  }))));
  return { id: set.id, band: bank.id, index, total: bank.sets.length,
    balloons: shuffle(instances, random), pairs, edges: repeatedEdges, spawnOrder,
    source: `content/vocabulary/adjective-game/${bank.id}.json`, status: set.status };
}

/** An alternate match must leave a complete matching for the remaining words. */
export function canFinish(round, remaining) {
  const partners = new Map(remaining.map((id) => [id, []]));
  for (const { a, b } of round.edges) {
    if (partners.has(a) && partners.has(b)) {
      partners.get(a).push(b);
      partners.get(b).push(a);
    }
  }

  function solve(unpaired) {
    if (unpaired.size === 0) return true;
    let word;
    let options;
    for (const id of unpaired) {
      const available = partners.get(id).filter((other) => unpaired.has(other));
      if (available.length === 0) return false;
      if (!options || available.length < options.length) {
        word = id;
        options = available;
      }
    }
    const rest = new Set(unpaired);
    rest.delete(word);
    return options.some((partner) => {
      rest.delete(partner);
      const solved = solve(rest);
      rest.add(partner);
      return solved;
    });
  }

  return solve(new Set(remaining));
}

export function checkMatch(round, matched, firstId, secondId) {
  const first = round.balloons.find((item) => item.id === firstId);
  const second = round.balloons.find((item) => item.id === secondId);
  if (!first || !second || firstId === secondId || matched.includes(firstId) || matched.includes(secondId)) return "ignored";
  if (first.color !== second.color) return "different-group";
  const edge = round.edges.find(({ a, b }) => (a === firstId && b === secondId) || (b === firstId && a === secondId));
  if (!edge) return "wrong";
  const remaining = round.balloons.map((item) => item.id).filter((id) => !matched.includes(id) && id !== firstId && id !== secondId);
  return canFinish(round, remaining) ? "correct" : "would-strand";
}

export function findHint(round, matched, selected = null) {
  return round.edges.find(({ a, b }) => (!selected || a === selected || b === selected)
    && checkMatch(round, matched, a, b) === "correct") ?? null;
}

export function roundScore(pairCount, errors = 0, hints = 0) {
  return Math.max(0, pairCount * 100 - errors * 10 - hints * 25);
}

export function nextSetIndex(total, completed = []) {
  const used = new Set(completed.filter((index) => Number.isInteger(index) && index >= 0 && index < total));
  for (let index = 0; index < total; index++) if (!used.has(index)) return index;
  return 0;
}
