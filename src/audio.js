/* ---------- Sonido sintetizado ---------- */
import { settings } from './state.js';

let AC = null,
  muted = false;
function audio() {
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
  } catch {}
}
function tone(f, d, type, v, slide) {
  if (!AC || muted || !settings.effects) return;
  const t = AC.currentTime,
    o = AC.createOscillator(),
    g = AC.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
  g.gain.setValueAtTime((v || 0.12) * settings.effects, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g).connect(AC.destination);
  o.start(t);
  o.stop(t + d + 0.03);
}
function noise(d, v, freq, q) {
  if (!AC || muted || !settings.effects) return;
  const len = Math.floor(AC.sampleRate * d),
    b = AC.createBuffer(1, len, AC.sampleRate),
    c = b.getChannelData(0);
  for (let i = 0; i < len; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = AC.createBufferSource();
  s.buffer = b;
  const f = AC.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = AC.createGain();
  g.gain.value = v * settings.effects;
  s.connect(f).connect(g).connect(AC.destination);
  s.start();
}
const SFX = {
  twang() {
    tone(240, 0.2, 'triangle', 0.12, 0.45);
    noise(0.05, 0.15, 3000, 2);
  },
  thunk() {
    tone(130, 0.12, 'sine', 0.25, 0.5);
    noise(0.05, 0.2, 600, 1);
  },
  clank() {
    tone(1500, 0.18, 'square', 0.04, 0.7);
    noise(0.12, 0.25, 4200, 3);
  },
  wood() {
    noise(0.09, 0.35, 900, 2);
    tone(170, 0.08, 'triangle', 0.1);
  },
  caw() {
    tone(720, 0.12, 'sawtooth', 0.05, 0.6);
    setTimeout(() => tone(660, 0.12, 'sawtooth', 0.05, 0.6), 130);
  },
  pickup() {
    tone(660, 0.1, 'sine', 0.12);
    setTimeout(() => tone(990, 0.15, 'sine', 0.12), 90);
  },
  win() {
    [392, 494, 587, 784].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.12), i * 130));
  },
  lose() {
    [300, 250, 200, 150].forEach((f, i) => setTimeout(() => tone(f, 0.45, 'sawtooth', 0.05), i * 170));
  },
};
function toggleMute() {
  muted = !muted;
  return muted;
}

export { audio, SFX, toggleMute };
