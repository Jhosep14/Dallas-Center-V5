const BASE_LEVEL_BY_DISPLAY_LEVEL = Object.freeze({
  A2: "A2",
  "A2+": "A2",
  B1: "B1",
  "B1+": "B1",
  B2: "B2",
  "B2+": "B2",
});

export function spellingBaseLevel(level) {
  return BASE_LEVEL_BY_DISPLAY_LEVEL[level];
}

export function isSpellingTargetAllowed(level, target) {
  const baseLevel = spellingBaseLevel(level);
  return Boolean(baseLevel) && target.cefr_level === baseLevel && target.source_level === baseLevel;
}

function wordLetters(word) {
  return [...word.toUpperCase().replace(/[^A-Z]/g, "")];
}

function tripleBoard(targets) {
  if (targets.length !== 3) return null;
  const words = targets.map((target) => wordLetters(target.english));
  if (words.some((word) => word.length < 4)) return null;
  const sets = words.map((word) => new Set(word));
  const common = [...sets[0]].filter((letter) => sets[1].has(letter) && sets[2].has(letter)).sort();
  const union = [...new Set(words.flat())].sort();
  return common.length > 0 && union.length <= 7 ? { common, union } : null;
}

function sourceSetIsValid(level, set) {
  const board = tripleBoard(set.targets);
  if (!board || !set.targets.every((target) => isSpellingTargetAllowed(level, target))) return false;
  const center = set.central_letter.toUpperCase();
  const bank = new Set(set.letter_bank.map((letter) => letter.toUpperCase()));
  return board.common.includes(center) && board.union.every((letter) => bank.has(letter));
}

export function resolveSpellingSet(level, set) {
  if (sourceSetIsValid(level, set)) {
    return {
      centerLetter: set.central_letter.toUpperCase(),
      letterBank: set.letter_bank.map((letter) => letter.toUpperCase()),
      targets: set.targets,
    };
  }
  throw new Error(`Invalid same-level Spelling Bee set: ${set.set_id} (${level}).`);
}
