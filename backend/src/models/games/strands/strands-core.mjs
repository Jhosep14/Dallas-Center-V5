const ROWS = 6;
const COLS = 8;
const DIRECTIONS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];
const ENGLISH_LETTERS =
  "EEEEEEEEEEEETTTTTTTTTAAAAAAAOOOOOOOIIIIIIINNNNNNRRRRRRSSSSSSHHHHHHDDDDLLLLCCCUUUMMFFPPGGWWYYBVKXJQZ";

export const STRANDS_ROWS = ROWS;
export const STRANDS_COLS = COLS;
export const STRANDS_GENERATOR_VERSION = "strands-v4";

export function normalizeLetters(value) {
  return String(value ?? "")
    .toUpperCase()
    .replace(/[^A-Z]/g, "");
}

export function coordKey([row, col]) {
  return `${row},${col}`;
}

export function samePath(first, second) {
  return (
    first.length === second.length &&
    first.every(
      (coord, index) =>
        coord[0] === second[index][0] && coord[1] === second[index][1],
    )
  );
}

export function reversePath(path) {
  return [...path].reverse();
}

export function isAdjacent(first, second) {
  const rowDistance = Math.abs(first[0] - second[0]);
  const columnDistance = Math.abs(first[1] - second[1]);
  return (
    rowDistance <= 1 && columnDistance <= 1 && rowDistance + columnDistance > 0
  );
}

function hashSeed(value) {
  let hash = 2166136261;
  for (const character of value) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function seededRandom(seed) {
  let state = typeof seed === "number" ? seed >>> 0 : hashSeed(String(seed));
  return () => {
    state += 0x6d2b79f5;
    let next = state;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(values, random) {
  const next = [...values];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
}

export function findWordPaths(grid, word, limit = 2) {
  const target = normalizeLetters(word);
  const matches = [];
  if (
    !target ||
    grid.length !== ROWS ||
    grid.some((row) => row.length !== COLS)
  )
    return matches;

  const visit = (row, col, letterIndex, path, used) => {
    if (matches.length >= limit || grid[row]?.[col] !== target[letterIndex])
      return;
    const coord = [row, col];
    const key = coordKey(coord);
    path.push(coord);
    used.add(key);
    if (letterIndex === target.length - 1) {
      matches.push(path.map(([pathRow, pathCol]) => [pathRow, pathCol]));
    } else {
      for (const [rowDelta, columnDelta] of DIRECTIONS) {
        const nextRow = row + rowDelta;
        const nextCol = col + columnDelta;
        const nextKey = `${nextRow},${nextCol}`;
        if (
          nextRow >= 0 &&
          nextRow < ROWS &&
          nextCol >= 0 &&
          nextCol < COLS &&
          !used.has(nextKey)
        ) {
          visit(nextRow, nextCol, letterIndex + 1, path, used);
        }
        if (matches.length >= limit) break;
      }
    }
    path.pop();
    used.delete(key);
  };

  for (let row = 0; row < ROWS && matches.length < limit; row += 1) {
    for (let col = 0; col < COLS && matches.length < limit; col += 1) {
      if (grid[row][col] === target[0]) visit(row, col, 0, [], new Set());
    }
  }
  return matches;
}

export function spansOppositeEdges(path) {
  const top = path.some(([row]) => row === 0);
  const bottom = path.some(([row]) => row === ROWS - 1);
  const left = path.some(([, col]) => col === 0);
  const right = path.some(([, col]) => col === COLS - 1);
  return (top && bottom) || (left && right);
}

function availableNeighbors(coord, occupied) {
  return DIRECTIONS.map(([rowDelta, columnDelta]) => [
    coord[0] + rowDelta,
    coord[1] + columnDelta,
  ]).filter(
    ([row, col]) =>
      row >= 0 &&
      row < ROWS &&
      col >= 0 &&
      col < COLS &&
      !occupied.has(`${row},${col}`),
  );
}

function findEdgePath(length, occupied, random) {
  const vertical = random() < 0.5;
  const starts = shuffled(
    vertical
      ? Array.from({ length: COLS }, (_, col) => [0, col])
      : Array.from({ length: ROWS }, (_, row) => [row, 0]),
    random,
  );
  const isDestination = ([row, col]) =>
    vertical ? row === ROWS - 1 : col === COLS - 1;
  const distanceToDestination = ([row, col]) =>
    vertical ? ROWS - 1 - row : COLS - 1 - col;

  const search = (path, used) => {
    const current = path[path.length - 1];
    const remainingMoves = length - path.length;
    if (remainingMoves === 0) return isDestination(current) ? path : null;
    if (
      distanceToDestination(current) > remainingMoves ||
      isDestination(current)
    )
      return null;
    const candidates = shuffled(availableNeighbors(current, occupied), random)
      .filter(
        (coord) =>
          !used.has(coordKey(coord)) &&
          distanceToDestination(coord) <= remainingMoves - 1,
      )
      .sort(
        (first, second) =>
          distanceToDestination(second) - distanceToDestination(first),
      );
    for (const candidate of candidates) {
      const key = coordKey(candidate);
      used.add(key);
      path.push(candidate);
      const result = search(path, used);
      if (result) return result;
      path.pop();
      used.delete(key);
    }
    return null;
  };

  for (const start of starts) {
    const key = coordKey(start);
    if (occupied.has(key)) continue;
    const result = search([start], new Set([key]));
    if (result) return result;
  }
  return null;
}

function findOpenPath(length, occupied, random, acceptsPath) {
  const starts = shuffled(
    Array.from({ length: ROWS * COLS }, (_, index) => [
      Math.floor(index / COLS),
      index % COLS,
    ]).filter((coord) => !occupied.has(coordKey(coord))),
    random,
  );
  let candidatesLeft;
  const search = (path, used) => {
    if (path.length === length) {
      candidatesLeft -= 1;
      return acceptsPath(path) ? path : null;
    }
    const current = path[path.length - 1];
    const candidates = shuffled(availableNeighbors(current, occupied), random)
      .filter((coord) => !used.has(coordKey(coord)))
      .sort(
        (first, second) =>
          availableNeighbors(first, occupied).length -
          availableNeighbors(second, occupied).length,
      );
    for (const candidate of candidates) {
      if (candidatesLeft === 0) break;
      const key = coordKey(candidate);
      used.add(key);
      path.push(candidate);
      const result = search(path, used);
      if (result) return result;
      path.pop();
      used.delete(key);
    }
    return null;
  };
  for (const start of starts) {
    candidatesLeft = 12;
    const result = search([start], new Set([coordKey(start)]));
    if (result) return result;
  }
  return null;
}

function chooseSpangram(set) {
  const current = set.paths.find((path) => path.kind === "spangram");
  const themeWords = set.paths.filter((path) => path.kind === "theme");
  const currentLetters = normalizeLetters(current?.letters);
  const semanticSpangrams = { THECLASSROOM: "CLASSROOM" };
  const semanticSpangram = semanticSpangrams[normalizeLetters(set.theme)];
  const themeWordLength = themeWords.reduce(
    (total, path) => total + normalizeLetters(path.letters).length,
    0,
  );
  if (
    semanticSpangram &&
    themeWordLength + semanticSpangram.length <= ROWS * COLS
  )
    return semanticSpangram;
  const duplicatesThemeWord = themeWords.some(
    (path) => normalizeLetters(path.letters) === currentLetters,
  );
  if (currentLetters.length >= 6 && !duplicatesThemeWord) return currentLetters;

  const normalizedTheme = normalizeLetters(set.theme);
  if (
    normalizedTheme.length >= 6 &&
    themeWordLength + normalizedTheme.length <= ROWS * COLS
  )
    return normalizedTheme;

  const replacements = {
    HOME: "ATHOME",
    TIME: "TIMESPAN",
    FOOD: "FOODSET",
    BODY: "BODYPARTS",
    WORK: "WORKSET",
    ARTS: "THEARTS",
    MIND: "THEMIND",
    INVENTION: "NEWIDEAS",
  };
  return replacements[currentLetters] ?? `${currentLetters}WORDS`;
}

function fillerLetter(random, forbiddenStarts, counts) {
  const preferred = ENGLISH_LETTERS.split("").filter(
    (letter) => !forbiddenStarts.has(letter) && (counts.get(letter) ?? 0) < 7,
  );
  const pool = preferred.length
    ? preferred
    : ENGLISH_LETTERS.split("").filter(
        (letter) => (counts.get(letter) ?? 0) < 8,
      );
  return pool[Math.floor(random() * pool.length)] ?? "E";
}

function sourceWordList(sourceTerms) {
  return sourceTerms
    .map((term) =>
      normalizeLetters(typeof term === "string" ? term : term.english),
    )
    .filter(Boolean);
}

function sourceDecoys(
  grid,
  sourceTerms,
  selectedWords,
  claimedCells = new Set(),
) {
  const selected = new Set(selectedWords);
  return [...new Set(sourceWordList(sourceTerms))]
    .filter(
      (word) =>
        word.length >= 3 &&
        !selected.has(word) &&
        !selectedWords.some((selectedWord) => selectedWord.includes(word)),
    )
    .filter((word) =>
      findWordPaths(grid, word, 64).some((path) =>
        path.every((coord) => !claimedCells.has(coordKey(coord))),
      ),
    );
}

function hasOnlyStoredPath(grid, record) {
  // A palindrome may spell the answer in both directions along the same path.
  const reversed = reversePath(record.path);
  const matches = findWordPaths(grid, record.letters, 3);
  return (
    matches.some((match) => samePath(match, record.path)) &&
    matches.every(
      (match) => samePath(match, record.path) || samePath(match, reversed),
    )
  );
}

function wordsConflict(first, second) {
  return first === second || first.includes(second) || second.includes(first);
}

export function prepareStrandsAnswers(
  set,
  sourceTerms = [],
  random = seededRandom(set.set_id),
) {
  const termsById = new Map(
    sourceTerms
      .filter((term) => typeof term !== "string")
      .map((term) => [term.term_id, term]),
  );
  const records = set.paths.map((path) => ({
    ...path,
    letters: normalizeLetters(path.letters),
  }));
  for (let pass = 0; pass < records.length * 2; pass += 1) {
    let conflict = null;
    for (let first = 0; first < records.length && !conflict; first += 1) {
      for (let second = first + 1; second < records.length; second += 1) {
        const firstWord = records[first].letters;
        const secondWord = records[second].letters;
        if (wordsConflict(firstWord, secondWord)) {
          const victim =
            records[first].kind === "spangram"
              ? first
              : records[second].kind === "spangram"
                ? second
                : firstWord.length <= secondWord.length
                  ? first
                  : second;
          conflict = { victim };
          break;
        }
      }
    }
    if (!conflict) {
      const shortIndex = records.findIndex(
        (record) => record.kind === "theme" && record.letters.length < 4,
      );
      if (shortIndex >= 0) conflict = { victim: shortIndex, minimumLength: 4 };
      else return records;
    }
    const victim = records[conflict.victim];
    if (victim.kind === "spangram") {
      const replacement = chooseSpangram({ ...set, paths: records });
      if (
        replacement !== victim.letters &&
        !records.some(
          (record, index) =>
            index !== conflict.victim &&
            wordsConflict(record.letters, replacement),
        )
      ) {
        records[conflict.victim] = {
          ...victim,
          answer: replacement,
          letters: replacement,
        };
        continue;
      }
    }
    const originalTerm = termsById.get(victim.term_id);
    const otherWords = records
      .filter((_, index) => index !== conflict.victim)
      .map((record) => record.letters);
    const candidateTerms = shuffled(
      sourceTerms.filter((term) => {
        if (typeof term === "string") return false;
        const word = normalizeLetters(term.english);
        const sameSection =
          !originalTerm?.section || term.section === originalTerm.section;
        return (
          sameSection &&
          word.length >= (conflict.minimumLength ?? 3) &&
          !otherWords.some((other) => wordsConflict(other, word))
        );
      }),
      random,
    ).sort(
      (first, second) =>
        normalizeLetters(first.english).length -
        normalizeLetters(second.english).length,
    );
    const candidate = candidateTerms.find((term) => {
      const nextLength = records.reduce(
        (total, record, index) =>
          total +
          (index === conflict.victim
            ? normalizeLetters(term.english).length
            : record.letters.length),
        0,
      );
      return nextLength <= ROWS * COLS;
    });
    if (!candidate && conflict.minimumLength) return records;
    if (!candidate)
      throw new Error(
        `${set.set_id}: no source-approved replacement exists for ${victim.letters}.`,
      );
    records[conflict.victim] = {
      ...victim,
      term_id: candidate.term_id,
      answer: candidate.english,
      letters: normalizeLetters(candidate.english),
    };
  }
  throw new Error(
    `${set.set_id}: selected answers contain unresolved duplicate or substring conflicts.`,
  );
}

function placeScatteredPaths(records, random) {
  const occupied = new Set();
  const placed = new Map();
  const grid = Array.from({ length: ROWS }, () => Array(COLS).fill("#"));
  const paint = (path, letters) =>
    path.forEach(([row, col], index) => {
      grid[row][col] = letters[index] ?? "#";
    });
  const place = (record, path) => {
    paint(path, record.letters);
    placed.set(record, path);
    path.forEach((coord) => occupied.add(coordKey(coord)));
  };
  const spangram = records.find((record) => record.kind === "spangram");
  const spangramPath = findEdgePath(spangram.letters.length, occupied, random);
  if (!spangramPath) return null;
  place(spangram, spangramPath);
  if (!hasOnlyStoredPath(grid, { ...spangram, path: spangramPath }))
    return null;

  const themeRecords = records
    .filter((record) => record !== spangram)
    .sort((first, second) => second.letters.length - first.letters.length);
  for (const record of themeRecords) {
    const path = findOpenPath(
      record.letters.length,
      occupied,
      random,
      (candidate) => {
        paint(candidate, record.letters);
        const unique =
          hasOnlyStoredPath(grid, { ...record, path: candidate }) &&
          [...placed].every(([other, path]) =>
            hasOnlyStoredPath(grid, { ...other, path }),
          );
        paint(candidate, "");
        return unique;
      },
    );
    if (!path) return null;
    place(record, path);
  }
  return records.map((record) => ({ ...record, path: placed.get(record) }));
}

function boardWalk() {
  return Array.from({ length: ROWS * COLS }, (_, index) => {
    const row = Math.floor(index / COLS);
    const col = index % COLS;
    return [row, row % 2 === 0 ? col : COLS - 1 - col];
  });
}

function varyBoardWalk(walk, random) {
  if (random() < 0.5) walk.reverse();
  const joins = walk.flatMap((coord, index) =>
    index > 1 && isAdjacent(walk[0], coord) ? [index] : [],
  );
  const join = joins[Math.floor(random() * joins.length)];
  if (join === undefined) return walk;
  // Joining the endpoint to a later cell and reversing the prefix keeps one continuous walk.
  return [...walk.slice(0, join).reverse(), ...walk.slice(join)];
}

function placeAlongWalk(records, walk, usedLength, random) {
  const placed = new Map();
  let offset = Math.floor(random() * (walk.length - usedLength + 1));
  for (const record of shuffled(records, random)) {
    const path = walk.slice(offset, offset + record.letters.length);
    if (record.kind === "spangram" && !spansOppositeEdges(path)) return null;
    placed.set(record, random() < 0.5 ? path : reversePath(path));
    offset += record.letters.length;
  }
  return records.map((record) => ({ ...record, path: placed.get(record) }));
}

export function generateStrandsSet(set, sourceTerms = []) {
  const random = seededRandom(set.set_id);
  const uniqueRecords = prepareStrandsAnswers(set, sourceTerms, random);
  const spangramLetters = chooseSpangram({ ...set, paths: uniqueRecords });
  const records = uniqueRecords.map((path) => ({
    ...path,
    answer: path.kind === "spangram" ? spangramLetters : String(path.answer),
    letters: path.kind === "spangram" ? spangramLetters : path.letters,
  }));
  const selectedWords = records.map((record) => record.letters);
  if (new Set(selectedWords).size !== selectedWords.length) {
    throw new Error(
      `${set.set_id}: selected answers are not unique after spangram normalization.`,
    );
  }
  const usedLength = selectedWords.reduce(
    (total, word) => total + word.length,
    0,
  );
  if (usedLength > ROWS * COLS) {
    throw new Error(
      `${set.set_id}: selected answers exceed the 48-cell board.`,
    );
  }

  let walk = boardWalk();
  for (let layoutAttempt = 0; layoutAttempt < 50_000; layoutAttempt += 1) {
    let pathRecords;
    if (layoutAttempt < 2500) {
      pathRecords = placeScatteredPaths(records, random);
    } else {
      // Dense sets can need all 48 cells. Slices of a full walk leave no stranded pockets.
      walk = varyBoardWalk(walk, random);
      pathRecords = placeAlongWalk(records, walk, usedLength, random);
    }
    if (!pathRecords) continue;

    const targetOnlyGrid = Array.from({ length: ROWS }, () =>
      Array(COLS).fill("#"),
    );
    for (const record of pathRecords)
      record.path.forEach(([row, col], letterIndex) => {
        targetOnlyGrid[row][col] = record.letters[letterIndex];
      });
    if (
      !pathRecords.every((record) => hasOnlyStoredPath(targetOnlyGrid, record))
    )
      continue;
    const occupied = new Set(
      pathRecords.flatMap((record) => record.path.map(coordKey)),
    );

    for (let fillerAttempt = 0; fillerAttempt < 120; fillerAttempt += 1) {
      const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(""));
      const counts = new Map();
      for (const record of pathRecords) {
        record.path.forEach(([row, col], letterIndex) => {
          const letter = record.letters[letterIndex];
          grid[row][col] = letter;
          counts.set(letter, (counts.get(letter) ?? 0) + 1);
        });
      }
      const forbiddenStarts = new Set(
        [...selectedWords, ...sourceWordList(sourceTerms)]
          .filter(Boolean)
          .map((word) => word[0]),
      );
      for (let row = 0; row < ROWS; row += 1) {
        for (let col = 0; col < COLS; col += 1) {
          if (!grid[row][col]) {
            const letter = fillerLetter(random, forbiddenStarts, counts);
            grid[row][col] = letter;
            counts.set(letter, (counts.get(letter) ?? 0) + 1);
          }
        }
      }
      const fillerCounts = new Map();
      for (let row = 0; row < ROWS; row += 1)
        for (let col = 0; col < COLS; col += 1) {
          if (!occupied.has(`${row},${col}`))
            fillerCounts.set(
              grid[row][col],
              (fillerCounts.get(grid[row][col]) ?? 0) + 1,
            );
        }
      const fillerCells = ROWS * COLS - occupied.size;
      if (
        fillerCells >= 8 &&
        Math.max(0, ...fillerCounts.values()) / fillerCells > 0.35
      )
        continue;
      if (!pathRecords.every((record) => hasOnlyStoredPath(grid, record)))
        continue;
      if (sourceDecoys(grid, sourceTerms, selectedWords, occupied).length)
        continue;
      return {
        ...set,
        generator_version: STRANDS_GENERATOR_VERSION,
        grid,
        paths: pathRecords,
      };
    }
  }
  throw new Error(
    `${set.set_id}: unable to generate a unique, decoy-free board.`,
  );
}

export function auditStrandsSet(set, sourceTerms = []) {
  const issues = [];
  const grid = set.grid;
  if (
    !Array.isArray(grid) ||
    grid.length !== ROWS ||
    grid.some((row) => !Array.isArray(row) || row.length !== COLS)
  ) {
    issues.push({
      code: "grid-size",
      message: "Grid must contain 6 rows and 8 columns.",
    });
    return {
      issues,
      passed: false,
      coverage: 0,
      fillerCells: ROWS * COLS,
      alternatePathWords: [],
      sourceDecoys: [],
    };
  }
  const paths = Array.isArray(set.paths) ? set.paths : [];
  if (paths.length !== 5)
    issues.push({
      code: "answer-count",
      message: `Expected 5 counted paths; found ${paths.length}.`,
    });
  if (paths.filter((path) => path.kind === "spangram").length !== 1)
    issues.push({
      code: "spangram-count",
      message: "Exactly one spangram is required.",
    });
  const used = new Set();
  const alternatePathWords = [];
  const selectedWords = paths.map((path) => normalizeLetters(path.letters));
  if (new Set(selectedWords).size !== selectedWords.length)
    issues.push({
      code: "duplicate-answer",
      message: "Counted answers must be unique.",
    });

  for (const path of paths) {
    const letters = path.path.map(([row, col]) => grid[row]?.[col]).join("");
    if (letters !== normalizeLetters(path.letters))
      issues.push({
        code: "letter-mismatch",
        message: `${path.letters} does not match its stored coordinates.`,
      });
    const own = new Set();
    path.path.forEach((coord, index) => {
      const key = coordKey(coord);
      if (own.has(key))
        issues.push({
          code: "path-reuse",
          message: `${path.letters} reuses a cell.`,
        });
      if (used.has(key))
        issues.push({
          code: "path-overlap",
          message: `${path.letters} overlaps another answer.`,
        });
      if (index > 0 && !isAdjacent(path.path[index - 1], coord))
        issues.push({
          code: "non-adjacent",
          message: `${path.letters} contains a non-adjacent step.`,
        });
      own.add(key);
      used.add(key);
    });
    if (!hasOnlyStoredPath(grid, path)) {
      alternatePathWords.push(path.letters);
      issues.push({
        code: "alternate-path",
        message: `${path.letters} must have exactly one path through adjacent cells, including paths that share cells.`,
      });
    }
    if (path.kind === "spangram" && !spansOppositeEdges(path.path)) {
      issues.push({
        code: "spangram-edges",
        message: `${path.letters} does not span opposite edges.`,
      });
    }
  }
  const sourceDecoyWords = sourceDecoys(grid, sourceTerms, selectedWords, used);
  sourceDecoyWords.forEach((word) =>
    issues.push({
      code: "source-decoy",
      message: `${word} is source vocabulary but is not counted.`,
    }),
  );
  const fillerCells = ROWS * COLS - used.size;
  const fillerCounts = new Map();
  for (let row = 0; row < ROWS; row += 1)
    for (let col = 0; col < COLS; col += 1) {
      if (!used.has(`${row},${col}`))
        fillerCounts.set(
          grid[row][col],
          (fillerCounts.get(grid[row][col]) ?? 0) + 1,
        );
    }
  const mostRepeatedFiller = Math.max(0, ...fillerCounts.values());
  if (fillerCells >= 8 && mostRepeatedFiller / fillerCells > 0.35) {
    issues.push({
      code: "filler-repetition",
      message: "Filler is dominated by one repeated letter.",
    });
  }
  return {
    issues,
    passed: issues.length === 0,
    coverage: used.size,
    fillerCells,
    alternatePathWords,
    sourceDecoys: sourceDecoyWords,
  };
}
