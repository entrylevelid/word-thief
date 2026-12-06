// Tiny sounds, synthesized with WebAudio: no audio files, no network.
// The context starts on the first user gesture (browsers require one).

let context = null;
let muted = false;

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (context) return context;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  context = new AudioContext();
  return context;
}

function blip(frequency, durationMs, type = 'sine', volume = 0.12) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + durationMs / 1000);
}

export function playPick() {
  blip(520, 60, 'sine', 0.06);
}

export function playSteal(combo = 1) {
  blip(660, 90, 'triangle', 0.12);
  setTimeout(() => blip(660 + 110 * Math.min(combo, 5), 120, 'triangle', 0.12), 70);
}

export function playInvalid() {
  blip(160, 140, 'square', 0.07);
}

export function playLock() {
  blip(220, 100, 'square', 0.08);
  setTimeout(() => blip(180, 120, 'square', 0.08), 90);
}

export function playShelve() {
  blip(300, 90, 'sawtooth', 0.06);
  setTimeout(() => blip(240, 130, 'sawtooth', 0.06), 80);
}

export function playWin() {
  [523, 659, 784, 1047].forEach((freq, i) => setTimeout(() => blip(freq, 160, 'triangle', 0.12), i * 110));
}

export function playLose() {
  [400, 350, 300].forEach((freq, i) => setTimeout(() => blip(freq, 180, 'triangle', 0.1), i * 140));
}
