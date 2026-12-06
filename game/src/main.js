// Word Thief: the game controller. Owns the state, the input, the clock
// and the Librarian; render.js paints it all.

import { buildGrid, applyGravity, findWords, isAdjacent, GRID_SIZE } from './grid.js';
import { scoreSteal } from './words.js';
import { createLibrarian, librarianTick, LOCK_DURATION_MS } from './librarian.js';
import { mulberry32 } from './random.js';
import * as render from './render.js';
import * as sound from './sound.js';

export const ROUND_MS = 180000; // 3-minute rounds
const MAX_HINTS = 3;

function params() {
  return new URLSearchParams(window.location.search);
}

function nowMs() {
  return Date.now();
}

const state = {
  phase: 'start', // 'start' | 'playing' | 'ended'
  seed: 1,
  rng: mulberry32(1),
  tiles: [],
  planted: [],
  trace: [],
  score: 0,
  haul: 0,
  combo: 1,
  previousWord: '',
  stolen: [],
  bestWord: null,
  maxCombo: 1,
  timeLeftMs: ROUND_MS,
  roundMs: ROUND_MS,
  clockMs: 0, // ms since the round started; the one clock locks use
  librarian: createLibrarian(),
  hintsLeft: MAX_HINTS,
  timerId: null,
  lastTick: 0,
  paused: false,
};

function traceWord() {
  return state.trace.map((i) => state.tiles[i].letter).join('');
}

function paintAll() {
  render.paintTiles(state.tiles, state.trace, state.clockMs);
  render.paintTrace(traceWord());
  render.paintHud(state);
}

// ---- round flow ----

function startRound(seed) {
  const built = buildGrid(seed);
  state.seed = seed;
  state.rng = mulberry32(seed * 7919 + 13);
  state.tiles = built.tiles;
  state.planted = built.planted;
  state.trace = [];
  state.score = 0;
  state.haul = 0;
  state.combo = 1;
  state.previousWord = '';
  state.stolen = [];
  state.bestWord = null;
  state.maxCombo = 1;
  state.timeLeftMs = ROUND_MS;
  state.clockMs = 0;
  state.librarian = createLibrarian();
  state.hintsLeft = MAX_HINTS;
  state.phase = 'playing';
  state.paused = false;
  render.hideOverlays();
  render.resetHistory();
  render.showMessage('Steal words from the grid. Beat the Librarian’s haul!', 'info');
  paintAll();
  state.lastTick = nowMs();
  state.timerId = setInterval(tick, 100);
}

function tick() {
  if (state.phase !== 'playing' || state.paused) return;
  const now = nowMs();
  const elapsed = now - state.lastTick;
  state.lastTick = now;
  state.timeLeftMs = Math.max(0, state.timeLeftMs - elapsed);

  const roundElapsed = state.roundMs - state.timeLeftMs;
  state.clockMs = roundElapsed;
  const { events, state: nextLibrarian } = librarianTick(
    state.librarian,
    state.tiles,
    roundElapsed,
    state.rng,
  );
  state.librarian = nextLibrarian;
  for (const event of events) {
    if (event.type === 'lock') {
      state.tiles[event.tile].lockedUntil = roundElapsed + LOCK_DURATION_MS;
      state.trace = state.trace.filter((i) => i !== event.tile);
      render.showMessage(`The Librarian locked a letter for ${LOCK_DURATION_MS / 1000} seconds!`, 'warn');
      sound.playLock();
    } else if (event.type === 'shelve') {
      state.tiles = applyGravity(state.tiles, event.path, state.rng);
      state.haul += event.points;
      state.trace = [];
      render.logLibrarian(`Shelved "${event.word}" (+${event.points})`);
      render.showMessage(`The Librarian shelved "${event.word}" (+${event.points} to her haul).`, 'warn');
      sound.playShelve();
    }
  }

  paintAll();
  if (state.timeLeftMs <= 0) endRound();
}

function endRound() {
  clearInterval(state.timerId);
  state.timerId = null;
  state.phase = 'ended';
  const won = state.score > state.haul;
  render.showEnd({
    won,
    score: state.score,
    haul: state.haul,
    words: state.stolen.length,
    bestWord: state.bestWord,
    maxCombo: state.maxCombo,
  });
  if (won) sound.playWin();
  else sound.playLose();
}

// ---- stealing ----

function stealWord(word, path) {
  const result = scoreSteal(word, state.previousWord, state.combo);
  if (!result.valid) {
    render.showMessage(result.reason, 'bad');
    sound.playInvalid();
    state.trace = [];
    paintAll();
    return false;
  }
  state.score += result.points;
  state.combo = result.combo;
  state.maxCombo = Math.max(state.maxCombo, result.combo);
  state.previousWord = word.toUpperCase();
  const entry = { word: word.toUpperCase(), points: result.points, combo: result.combo };
  state.stolen.push(entry);
  if (!state.bestWord || result.points > state.bestWord.points) state.bestWord = entry;
  state.tiles = applyGravity(state.tiles, path, state.rng);
  state.trace = [];
  render.addStolenWord(entry);
  // In a screenshot shot the board is frozen, so a fading popup would sit
  // mid-animation in the picture; the points are already in the history
  // list and the message bar. In live play the popup floats up and fades.
  if (!params().get('shot')) render.floatPoints(`+${result.points}`);
  render.showMessage(
    result.combo > 1
      ? `Stole "${entry.word}" for ${result.points} points — combo x${result.combo}!`
      : `Stole "${entry.word}" for ${result.points} points.`,
    'good',
  );
  sound.playSteal(result.combo);
  paintAll();
  return true;
}

function submitTrace() {
  if (state.phase !== 'playing' || state.paused) return;
  const word = traceWord();
  if (word.length < 3) {
    render.showMessage('Trace at least 3 letters first.', 'info');
    return;
  }
  stealWord(word, [...state.trace]);
}

// ---- input ----

function tryExtendTrace(index) {
  if (state.phase !== 'playing' || state.paused) return;
  const tile = state.tiles[index];
  if (!tile || tile.lockedUntil > state.clockMs) return;
  const pos = state.trace.indexOf(index);
  if (pos >= 0) {
    // Clicking a traced tile cuts the trace back to before it.
    state.trace = state.trace.slice(0, pos);
    paintAll();
    return;
  }
  if (state.trace.length > 0) {
    const last = state.trace[state.trace.length - 1];
    if (!isAdjacent(last, index)) {
      render.showMessage('Letters must touch — pick a tile next to the last one.', 'info');
      return;
    }
  }
  state.trace.push(index);
  sound.playPick();
  paintAll();
}

function typeLetter(letter) {
  if (state.phase !== 'playing' || state.paused) return;
  const upper = letter.toUpperCase();
  const last = state.trace.length > 0 ? state.trace[state.trace.length - 1] : null;
  const candidates = state.tiles
    .map((tile, i) => ({ tile, i }))
    .filter(({ tile, i }) => {
      if (tile.letter !== upper) return false;
      if (tile.lockedUntil > state.clockMs) return false;
      if (state.trace.includes(i)) return false;
      if (last === null) return true;
      return isAdjacent(last, i);
    });
  if (candidates.length === 0) {
    render.showMessage(`No "${upper}" next to your trace.`, 'info');
    sound.playInvalid();
    return;
  }
  state.trace.push(candidates[0].i);
  sound.playPick();
  paintAll();
}

function undoTrace() {
  if (state.trace.length === 0) return;
  state.trace.pop();
  paintAll();
}

function clearTrace() {
  if (state.trace.length === 0) return;
  state.trace = [];
  paintAll();
}

function useHint() {
  if (state.phase !== 'playing' || state.paused) return;
  if (state.hintsLeft <= 0) {
    render.showMessage('Out of hints for this round.', 'info');
    return;
  }
  const words = findWords(state.tiles, state.clockMs, 10);
  if (words.length === 0) {
    render.showMessage('No word on the board right now — wait for the refill.', 'info');
    return;
  }
  state.hintsLeft--;
  const hint = words[0];
  render.showMessage(`Hint: a ${hint.word.length}-letter word hides here — its tiles are glowing.`, 'info');
  document.getElementById('hints-left').textContent = String(state.hintsLeft);
  const grid = document.getElementById('grid');
  for (const index of hint.path) grid.children[index].classList.add('is-hint');
  setTimeout(() => {
    for (const index of hint.path) grid.children[index].classList.remove('is-hint');
  }, 2000);
}

// ---- screenshot shots ----
// ?shot=start  -> the how-to-play screen
// ?shot=play   -> a round in progress (fixed seed, a few words already stolen)
// ?shot=end   -> the end-of-round screen
// ?seed=N      -> the grid seed (default: random)

function simulatePlay(seed) {
  startRound(seed);
  clearInterval(state.timerId);
  state.timerId = null;
  // Steal two words so the board shows a score, a history and a combo.
  for (let n = 0; n < 2; n++) {
    const words = findWords(state.tiles, 0, 10);
    if (words.length === 0) break;
    const choice = words[Math.min(n, words.length - 1)];
    stealWord(choice.word, choice.path);
  }
  // Mid-round clock, one locked tile, a rival haul to chase.
  state.timeLeftMs = 135000;
  state.clockMs = ROUND_MS - state.timeLeftMs;
  state.haul = 41;
  const open = state.tiles.map((t, i) => i).filter((i) => state.tiles[i].lockedUntil <= state.clockMs);
  if (open.length > 0) state.tiles[open[2 % open.length]].lockedUntil = state.clockMs + 60000;
  // A trace in progress, so the trace bar is alive.
  const words = findWords(state.tiles, state.clockMs, 5);
  if (words.length > 0 && words[0].path.length >= 2) {
    state.trace = words[0].path.slice(0, 2);
  }
  state.phase = 'playing';
  paintAll();
}

function simulateEnd(seed) {
  startRound(seed);
  clearInterval(state.timerId);
  state.timerId = null;
  for (let n = 0; n < 5; n++) {
    const words = findWords(state.tiles, 0, 10);
    if (words.length === 0) break;
    const choice = words[n % words.length];
    stealWord(choice.word, choice.path);
  }
  state.haul = Math.max(0, state.score - 23);
  state.timeLeftMs = 0;
  state.clockMs = ROUND_MS;
  state.phase = 'ended';
  paintAll();
  render.showEnd({
    won: state.score > state.haul,
    score: state.score,
    haul: state.haul,
    words: state.stolen.length,
    bestWord: state.bestWord,
    maxCombo: state.maxCombo,
  });
}

// ---- boot ----

export function boot() {
  render.buildGrid(tryExtendTrace);
  render.resetHistory();

  document.getElementById('play-button').addEventListener('click', () => {
    document.getElementById('close-howto').hidden = true;
    const seed = Number(params().get('seed') ?? Date.now() % 100000);
    startRound(seed);
  });
  document.getElementById('play-again-button').addEventListener('click', () => {
    document.getElementById('close-howto').hidden = true;
    const seed = Number(params().get('seed') ?? Date.now() % 100000);
    startRound(seed);
  });
  document.getElementById('submit-word').addEventListener('click', submitTrace);
  document.getElementById('clear-trace').addEventListener('click', clearTrace);
  document.getElementById('hint-button').addEventListener('click', useHint);
  document.getElementById('mute-button').addEventListener('click', (event) => {
    sound.setMuted(!sound.isMuted());
    event.currentTarget.textContent = sound.isMuted() ? 'Sound: off' : 'Sound: on';
  });
  document.getElementById('howto-button').addEventListener('click', () => {
    if (state.phase === 'playing') {
      state.paused = true;
      clearInterval(state.timerId);
      state.timerId = null;
      document.getElementById('close-howto').hidden = false;
    }
    render.showStart();
  });
  document.getElementById('close-howto').addEventListener('click', () => {
    render.hideOverlays();
    if (state.phase === 'playing' && state.paused) {
      state.paused = false;
      state.lastTick = nowMs();
      state.timerId = setInterval(tick, 100);
    }
  });

  document.addEventListener('keydown', (event) => {
    if (state.phase !== 'playing' || state.paused) return;
    if (/^[a-zA-Z]$/.test(event.key)) {
      typeLetter(event.key);
    } else if (event.key === 'Backspace') {
      event.preventDefault();
      undoTrace();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      submitTrace();
    } else if (event.key === 'Escape') {
      clearTrace();
    }
  });

  const shot = params().get('shot');
  const seed = Number(params().get('seed') ?? 1);
  if (shot === 'play') {
    simulatePlay(Number.isFinite(seed) ? seed : 1);
  } else if (shot === 'end') {
    simulateEnd(Number.isFinite(seed) ? seed : 1);
  } else {
    render.showStart();
    paintAll();
  }
}

// Expose a little of the state for the automated tests (Node + headless).
export function gameState() {
  return state;
}
