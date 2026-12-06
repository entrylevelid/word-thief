// Rendering: every DOM update for Word Thief lives here.
// main.js owns the state and the input; this file only paints it.

import { LETTER_VALUES } from './dictionary.js';

function el(id) {
  return document.getElementById(id);
}

function formatTime(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

// Build the 5x5 tile buttons once. `onTile` receives the tile index.
export function buildGrid(onTile) {
  const grid = el('grid');
  grid.innerHTML = '';
  for (let i = 0; i < 25; i++) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tile';
    button.dataset.index = String(i);
    button.setAttribute('aria-label', `Tile ${i + 1}`);
    button.addEventListener('click', () => onTile(i));
    grid.appendChild(button);
  }
}

// Paint the tiles: letters, values, locked and traced states.
export function paintTiles(tiles, trace, now) {
  const grid = el('grid');
  for (let i = 0; i < tiles.length; i++) {
    const button = grid.children[i];
    const tile = tiles[i];
    const locked = tile.lockedUntil > now;
    const tracePos = trace.indexOf(i);
    button.innerHTML = '';
    const letter = document.createElement('span');
    letter.className = 'tile-letter';
    letter.textContent = tile.letter;
    button.appendChild(letter);
    const value = document.createElement('span');
    value.className = 'tile-value';
    value.textContent = String(LETTER_VALUES[tile.letter] ?? 1);
    button.appendChild(value);
    if (locked) {
      const lock = document.createElement('span');
      lock.className = 'tile-lock';
      lock.setAttribute('aria-label', 'Locked by the Librarian');
      lock.innerHTML = '<span class="lock-shackle"></span><span class="lock-body"></span>';
      button.appendChild(lock);
    }
    button.classList.toggle('is-locked', locked);
    button.classList.toggle('is-traced', tracePos >= 0);
    button.classList.toggle('is-last', tracePos === trace.length - 1 && trace.length > 0);
    button.disabled = locked;
    button.setAttribute('aria-label', `Tile ${i + 1}: ${tile.letter}${locked ? ', locked' : ''}`);
  }
}

export function paintTrace(word) {
  el('trace-word').textContent = word || 'Trace a word…';
  el('trace-word').classList.toggle('is-empty', word.length === 0);
  el('submit-word').disabled = word.length < 3;
}

export function paintHud(state) {
  el('score').textContent = String(state.score);
  el('haul').textContent = String(state.haul);
  el('combo').textContent = `x${state.combo}`;
  el('combo').classList.toggle('is-hot', state.combo > 1);
  el('timer').textContent = formatTime(state.timeLeftMs);
  const fraction = Math.max(0, Math.min(1, state.timeLeftMs / state.roundMs));
  el('timer-bar').style.width = `${fraction * 100}%`;
  el('timer-bar').classList.toggle('is-low', state.timeLeftMs <= 30000);
  el('words-count').textContent = String(state.stolen.length);
  el('best-word').textContent = state.bestWord ? `${state.bestWord.word} (+${state.bestWord.points})` : '—';
}

// One stolen word, newest first, in the history list.
export function addStolenWord(entry) {
  const list = el('stolen-list');
  const empty = list.querySelector('.history-empty');
  if (empty) empty.remove();
  const item = document.createElement('li');
  item.className = 'history-item';
  const word = document.createElement('span');
  word.className = 'history-word';
  word.textContent = entry.word;
  const points = document.createElement('span');
  points.className = 'history-points';
  points.textContent = `+${entry.points}${entry.combo > 1 ? `  x${entry.combo}` : ''}`;
  item.appendChild(word);
  item.appendChild(points);
  list.prepend(item);
}

// A line in the Librarian's log, newest first.
export function logLibrarian(text) {
  const list = el('librarian-log');
  const empty = list.querySelector('.history-empty');
  if (empty) empty.remove();
  const item = document.createElement('li');
  item.className = 'history-item librarian-item';
  item.textContent = text;
  list.prepend(item);
}

// A short feedback message under the grid (valid, invalid, lock, shelve).
export function showMessage(text, kind = 'info') {
  const box = el('message');
  box.textContent = text;
  box.className = `message message-${kind}`;
}

// A floating "+12" popup over the grid that fades away.
export function floatPoints(text) {
  const grid = el('grid');
  const popup = document.createElement('span');
  popup.className = 'float-points';
  popup.textContent = text;
  popup.style.left = `${20 + Math.random() * 60}%`;
  popup.style.top = `${10 + Math.random() * 30}%`;
  grid.appendChild(popup);
  setTimeout(() => popup.remove(), 1100);
}

export function showStart() {
  el('start-screen').hidden = false;
  el('end-screen').hidden = true;
}

export function showEnd(stats) {
  el('start-screen').hidden = true;
  const end = el('end-screen');
  end.hidden = false;
  el('end-title').textContent = stats.won
    ? 'You out-thieved the Librarian!'
    : 'The Librarian kept the vault.';
  el('end-line').textContent = stats.won
    ? `Final score ${stats.score} against her haul of ${stats.haul}. The vault is yours.`
    : `Final score ${stats.score} against her haul of ${stats.haul}. She shelved the rest.`;
  el('stat-score').textContent = String(stats.score);
  el('stat-haul').textContent = String(stats.haul);
  el('stat-words').textContent = String(stats.words);
  el('stat-best').textContent = stats.bestWord ? `${stats.bestWord.word} (+${stats.bestWord.points})` : '—';
  el('stat-combo').textContent = `x${stats.maxCombo}`;
}

export function hideOverlays() {
  el('start-screen').hidden = true;
  el('end-screen').hidden = true;
}

export function resetHistory() {
  el('stolen-list').innerHTML = '<li class="history-empty">No words stolen yet.</li>';
  el('librarian-log').innerHTML = '<li class="history-empty">The Librarian is watching…</li>';
}
