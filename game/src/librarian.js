// The Librarian: the rival who guards the vault.
// Every so often she locks a letter the thief needs, and every so often she
// shelves a whole word off the board into her own haul. Pure logic, no DOM:
// the caller owns the clock and applies the returned events.

import { bestWord } from './grid.js';
import { baseScore } from './words.js';
import { pick } from './random.js';

export const LOCK_EVERY_MS = 15000;
export const LOCK_DURATION_MS = 6000;
export const SHELVE_EVERY_MS = 30000;

// The Librarian's state: when she next locks, when she next shelves.
export function createLibrarian() {
  return { nextLockAt: LOCK_EVERY_MS, nextShelveAt: SHELVE_EVERY_MS };
}

// Advance the Librarian to `now` (ms since the round started).
// Returns { events, state } where events is a list of:
//   { type: 'lock', tile } — tile locked until now + LOCK_DURATION_MS
//   { type: 'shelve', word, path, points } — word removed, points to her haul
// The caller applies locks and gravity, and adds shelve points to her haul.
export function librarianTick(state, tiles, now, rng) {
  const next = { ...state };
  const events = [];

  if (now >= state.nextLockAt) {
    const open = tiles.map((t, i) => i).filter((i) => tiles[i].lockedUntil <= now);
    if (open.length > 0) {
      events.push({ type: 'lock', tile: pick(rng, open) });
    }
    next.nextLockAt = now + LOCK_EVERY_MS;
  }

  if (now >= state.nextShelveAt) {
    const pick_ = bestWord(tiles, now);
    if (pick_) {
      events.push({
        type: 'shelve',
        word: pick_.word,
        path: pick_.path,
        points: baseScore(pick_.word),
      });
    }
    next.nextShelveAt = now + SHELVE_EVERY_MS;
  }

  return { events, state: next };
}
