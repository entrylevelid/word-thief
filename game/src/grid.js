// The 5x5 letter grid: generation, planting, gravity, and word finding.
// Everything here is pure (no DOM), so Node can import it for tests.

import { WORDS, isPrefix, isWord, letterValue } from './dictionary.js';
import { drawLetter, mulberry32, pick, shuffle } from './random.js';

export const GRID_SIZE = 5;
export const MIN_WORD = 3;

// A tile: { letter, lockedUntil (ms on the round clock, 0 = not locked), id }.
// The grid is a flat array of 25 tiles, row-major.

// Build a fresh grid. `seed` makes it deterministic. A few dictionary words
// are planted along random paths first, so the board always holds real
// words to steal; the remaining tiles are drawn from the letter bag.
export function buildGrid(seed, wordsToPlant = 3) {
  const rng = mulberry32(seed);
  const letters = new Array(GRID_SIZE * GRID_SIZE).fill(null);

  const plantable = [...WORDS].filter((w) => w.length >= 4 && w.length <= 6);
  const targets = shuffle(rng, plantable).slice(0, wordsToPlant);
  const planted = [];

  for (const word of targets) {
    const path = findPlantPath(rng, letters, word.length);
    if (!path) continue;
    path.forEach((index, i) => {
      letters[index] = word[i];
    });
    planted.push({ word, path });
  }

  for (let i = 0; i < letters.length; i++) {
    if (letters[i] === null) letters[i] = drawLetter(rng);
  }

  const tiles = letters.map((letter, index) => ({
    id: index,
    letter,
    lockedUntil: 0,
  }));
  return { tiles, planted };
}

// Find a random adjacent path of `length` cells through empty cells.
// Returns an array of flat indexes, or null when no path fits.
export function findPlantPath(rng, letters, length) {
  const empty = letters.map((letter, i) => (letter === null ? i : -1)).filter((i) => i >= 0);
  const starts = shuffle(rng, empty);
  for (const start of starts) {
    const path = [start];
    const used = new Set([start]);
    let ok = true;
    while (path.length < length) {
      const last = path[path.length - 1];
      const options = neighbours(last).filter((n) => letters[n] === null && !used.has(n));
      if (options.length === 0) {
        ok = false;
        break;
      }
      const next = pick(rng, options);
      path.push(next);
      used.add(next);
    }
    if (ok) return path;
  }
  return null;
}

// Flat-index neighbours (8 directions, no wrapping across rows).
export function neighbours(index) {
  const row = Math.floor(index / GRID_SIZE);
  const col = index % GRID_SIZE;
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = row + dr;
      const c = col + dc;
      if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE) out.push(r * GRID_SIZE + c);
    }
  }
  return out;
}

export function isAdjacent(a, b) {
  return neighbours(a).includes(b);
}

// Remove the tiles at `indexes` and let the letters above fall down,
// drawing fresh letters from the bag at the top. Returns the new tiles.
export function applyGravity(tiles, indexes, rng) {
  const removed = new Set(indexes);
  const next = tiles.map((tile) => ({ ...tile }));
  for (let col = 0; col < GRID_SIZE; col++) {
    const column = [];
    for (let row = GRID_SIZE - 1; row >= 0; row--) {
      const index = row * GRID_SIZE + col;
      if (!removed.has(index)) column.push(next[index].letter);
    }
    let row = GRID_SIZE - 1;
    for (const letter of column) {
      next[row * GRID_SIZE + col] = {
        ...next[row * GRID_SIZE + col],
        letter,
        lockedUntil: 0,
      };
      row--;
    }
    while (row >= 0) {
      next[row * GRID_SIZE + col] = {
        ...next[row * GRID_SIZE + col],
        letter: drawLetter(rng),
        lockedUntil: 0,
      };
      row--;
    }
  }
  return next;
}

// Find every dictionary word currently traceable on the grid, as
// { word, path } entries, longest and highest-value first. Locked tiles
// are skipped, so the Librarian's locks really do hide words.
export function findWords(tiles, now = 0, maxWords = 40) {
  const found = new Map();
  const letters = tiles.map((t) => t.letter);
  const locked = tiles.map((t) => t.lockedUntil > now);

  function dfs(index, visited, text, path) {
    if (visited.has(index) || locked[index]) return;
    const nextText = text + letters[index];
    if (!isPrefix(nextText)) return;
    const nextPath = [...path, index];
    const nextVisited = new Set(visited);
    nextVisited.add(index);
    if (nextText.length >= MIN_WORD && isWord(nextText) && !found.has(nextText)) {
      found.set(nextText, nextPath);
      if (found.size >= maxWords) return;
    }
    if (nextText.length >= 8) return;
    for (const n of neighbours(index)) dfs(n, nextVisited, nextText, nextPath);
  }

  for (let i = 0; i < tiles.length; i++) dfs(i, new Set(), '', []);
  return [...found.entries()]
    .map(([word, path]) => ({ word, path }))
    .sort((a, b) => b.word.length - a.word.length || a.word.localeCompare(b.word));
}

// The single best word on the board by base letter value (the Librarian's pick).
export function bestWord(tiles, now = 0) {
  const words = findWords(tiles, now, 200);
  if (words.length === 0) return null;
  let best = null;
  let bestValue = -1;
  for (const entry of words) {
    const value = entry.word.split('').reduce((sum, ch) => sum + letterValue(ch), 0);
    if (value > bestValue) {
      bestValue = value;
      best = entry;
    }
  }
  return best;
}
