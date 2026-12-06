// Seeded random numbers and the letter bag for Word Thief.
// Everything here is pure: no DOM, no network, so Node can import it for tests.

// mulberry32: a small, fast, seedable PRNG. Same seed -> same sequence.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// English letter frequencies, as a weighted bag. Vowels are boosted a little
// so a fresh grid almost always holds real words.
export const LETTER_BAG = [
  ['E', 12], ['A', 9], ['I', 9], ['O', 8], ['N', 6], ['R', 6], ['T', 6],
  ['L', 4], ['S', 4], ['U', 4], ['D', 4], ['G', 3], ['B', 2], ['C', 2],
  ['M', 2], ['P', 2], ['F', 2], ['H', 2], ['V', 2], ['W', 2], ['Y', 2],
  ['K', 1], ['J', 1], ['X', 1], ['Q', 1], ['Z', 1],
];

const BAG_TOTAL = LETTER_BAG.reduce((sum, [, weight]) => sum + weight, 0);

// Draw one letter from the bag with the given random function.
export function drawLetter(rng) {
  let roll = rng() * BAG_TOTAL;
  for (const [letter, weight] of LETTER_BAG) {
    roll -= weight;
    if (roll <= 0) return letter;
  }
  return 'E';
}

// Pick a random element of an array with the given random function.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// Shuffle a copy of an array (Fisher-Yates) with the given random function.
export function shuffle(rng, items) {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
