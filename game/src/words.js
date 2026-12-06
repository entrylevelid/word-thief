// Scoring and combos for Word Thief. Pure functions, no DOM.

import { isWord, letterValue } from './dictionary.js';
import { MIN_WORD } from './grid.js';

// Length multiplier: longer heists pay disproportionately more.
export function lengthMultiplier(wordLength) {
  if (wordLength <= 3) return 1;
  if (wordLength === 4) return 1.5;
  if (wordLength === 5) return 2;
  if (wordLength === 6) return 2.5;
  return 3;
}

// Base value of a word: the sum of its letters' rarity values,
// scaled by its length. No combo applied here.
export function baseScore(word) {
  const letters = word.toUpperCase().split('').reduce((sum, ch) => sum + letterValue(ch), 0);
  return Math.round(letters * lengthMultiplier(word.length));
}

// A combo chains when the new word shares at least one letter with the
// previous stolen word. The multiplier is the chain length (1, 2, 3...).
export function comboMultiplier(previousWord, nextWord, currentCombo) {
  if (!previousWord) return 1;
  const prevLetters = new Set(previousWord.toUpperCase());
  const shares = nextWord.toUpperCase().split('').some((ch) => prevLetters.has(ch));
  return shares ? currentCombo + 1 : 1;
}

// Full scoring for one steal. Returns { base, combo, points, valid, reason }.
export function scoreSteal(word, previousWord, currentCombo) {
  const upper = word.toUpperCase();
  if (upper.length < MIN_WORD) {
    return { base: 0, combo: 1, points: 0, valid: false, reason: `Too short: words need at least ${MIN_WORD} letters.` };
  }
  if (!isWord(upper)) {
    return { base: 0, combo: 1, points: 0, valid: false, reason: `"${upper}" is not in the vault's dictionary.` };
  }
  const base = baseScore(upper);
  const combo = comboMultiplier(previousWord, upper, currentCombo);
  return { base, combo, points: base * combo, valid: true, reason: '' };
}
