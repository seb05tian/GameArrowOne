import { S, settings } from './state.js';
import { rand } from './utils.js';

const THEMES = {
  menu: {
    step: 0.32,
    notes: [62, 65, 69, null, 67, 65, 64, 62, 60, 62, 65, 67, 69, null, 65, 64],
    bass: [50, 46, 48, 45],
    drum: 0,
  },
  battle: {
    step: 0.22,
    notes: [57, 57, 60, 64, 62, null, 60, 57, 55, 60, 62, 67, 64, 62, 60, null],
    bass: [45, 50, 43, 48],
    drum: 0.09,
  },
  boss: {
    step: 0.245,
    notes: [50, null, 50, 53, 56, 55, 53, null, 48, null, 48, 51, 55, 53, 51, 49],
    bass: [38, 38, 36, 37],
    drum: 0.16,
  },
};

let AC, master, effects, music, noiseBuffer, cue;
let muted = false;

function audio() {
  try {
    if (!AC) {
      AC = new (window.AudioContext || window.webkitAudioContext)();
      master = AC.createGain();
      effects = AC.createGain();
      music = AC.createGain();
      master.gain.value = muted ? 0 : 0.8;
      effects.gain.value = settings.effects;
      music.gain.value = settings.music;
      effects.connect(master);
      music.connect(master);
      master.connect(AC.destination);
    }
    if (AC.state === 'suspended' || AC.state === 'interrupted') AC.resume().catch(() => {});
  } catch {}
}
function fade(bus, value, duration = 0.06) {
  const t = AC.currentTime,
    gain = bus.gain;
  const current = gain.value;
  gain.cancelScheduledValues(t);
  gain.setValueAtTime(current, t);
  gain.linearRampToValueAtTime(value, t + duration);
}
function updateVolumes() {
  if (!master) return;
  fade(master, muted ? 0 : 0.8);
  fade(effects, settings.effects);
  fade(music, settings.music);
}
function toggleMute() {
  muted = !muted;
  updateVolumes();
  return muted;
}
function tone(f, d, type, volume, slide = 1, at = AC?.currentTime, bus = effects) {
  if (AC?.state !== 'running' || muted || (bus === effects && !settings.effects)) return;
  const oscillator = AC.createOscillator(),
    envelope = AC.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(f, at);
  if (slide !== 1) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), at + d);
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(volume, at + 0.008);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + d);
  oscillator.connect(envelope).connect(bus);
  oscillator.start(at);
  oscillator.stop(at + d);
}
function noise(d, volume, frequency, resonance) {
  if (AC?.state !== 'running' || muted || !settings.effects) return;
  if (!noiseBuffer) {
    noiseBuffer = AC.createBuffer(1, Math.floor(AC.sampleRate * 0.6), AC.sampleRate);
    const samples = noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = rand(-1, 1);
  }
  const t = AC.currentTime;
  const source = AC.createBufferSource(),
    filter = AC.createBiquadFilter(),
    gain = AC.createGain();
  source.buffer = noiseBuffer;
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = resonance;
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + d);
  source.connect(filter).connect(gain).connect(effects);
  source.start(t, rand(0, 0.6 - d), d);
}
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

function syncAudio() {
  if (AC?.state !== 'running') return;
  const now = AC.currentTime;
  const inBattle = S.state === 'play' || S.state === 'paused' || S.state === 'ending';
  const name = inBattle ? (S.chars.at(-1)?.boss ? 'boss' : 'battle') : 'menu';
  if (cue?.name !== name) {
    if (cue) {
      const old = cue.bus;
      fade(old, 0, 0.14);
      setTimeout(() => old.disconnect(), 170);
    }
    const bus = AC.createGain();
    bus.gain.value = 0;
    bus.connect(music);
    fade(bus, 1, 0.13);
    cue = { name, bus, index: 0, at: now + 0.025 };
  }
  if (muted || !settings.music) return;
  if (cue.at < now - 0.08) cue.at = now + 0.025;
  const { step, notes, bass, drum } = THEMES[name];
  while (cue.at < now + 0.16) {
    const { at, index, bus } = cue;
    const n = notes[index];
    const beat = index % 4;
    if (n !== null) {
      tone(hz(n), step * 1.3, 'triangle', beat === 0 ? 0.12 : 0.082, 1, at, bus);
      tone(hz(n + 12), step * 0.49, 'sine', 0.028, 1, at, bus);
    }
    if (beat === 0) tone(hz(bass[index / 4]), step * 3.55, 'triangle', 0.085, 1, at, bus);
    if (drum && (beat === 0 || (name === 'boss' && beat === 2))) {
      tone(beat === 0 ? 94 : 123, 0.19, 'sine', drum * (beat === 0 ? 1 : 0.65), 0.36, at, bus);
    }
    cue.at += step;
    cue.index = (index + 1) % notes.length;
  }
}

const SFX = {
  twang() {
    tone(rand(220, 270), 0.2, 'triangle', 0.12, 0.45);
    noise(0.055, 0.15, rand(2400, 3300), 2);
  },
  bolt() {
    tone(rand(160, 210), 0.12, 'square', 0.07, 0.55);
    noise(0.09, 0.19, rand(1600, 2250), 2.5);
  },
  throwPot() {
    tone(rand(310, 390), 0.18, 'triangle', 0.09, 0.76);
    noise(0.17, 0.08, rand(420, 670), 0.7);
  },
  thunk() {
    tone(rand(105, 155), rand(0.09, 0.15), 'sine', 0.23, 0.5);
    noise(0.065, 0.2, rand(430, 740), 1);
  },
  clank() {
    tone(rand(1100, 1700), rand(0.12, 0.2), 'triangle', 0.12, 0.71);
    noise(0.13, 0.23, rand(3100, 4600), 3);
  },
  wood() {
    noise(0.095, 0.31, rand(760, 1150), 2);
    tone(rand(135, 205), 0.08, 'triangle', 0.13);
  },
  crack() {
    noise(0.26, 0.41, rand(1300, 1850), 1.5);
    tone(rand(82, 117), 0.16, 'triangle', 0.21, 0.47);
  },
  stone() {
    noise(0.1, 0.25, rand(1700, 2450), 4);
    tone(rand(490, 625), 0.115, 'triangle', 0.13, 0.78);
  },
  fire() {
    noise(0.35, 0.28, rand(490, 870), 0.8);
    tone(rand(96, 132), 0.18, 'sine', 0.13, 0.54);
  },
  oil() {
    noise(0.32, 0.35, rand(285, 420), 1.1);
    tone(rand(230, 290), 0.26, 'sine', 0.16, 0.28);
  },
  caw() {
    const at = AC?.currentTime;
    tone(720, 0.12, 'sawtooth', 0.05, 0.6);
    tone(660, 0.12, 'sawtooth', 0.05, 0.6, at + 0.13);
  },
  pickup() {
    const at = AC?.currentTime;
    tone(660, 0.1, 'sine', 0.12);
    tone(990, 0.15, 'sine', 0.12, 1, at + 0.09);
  },
  win() {
    const at = AC?.currentTime;
    [392, 494, 587, 784].forEach((f, i) => tone(f, 0.4, 'triangle', 0.12, 1, at + i * 0.13));
  },
  lose() {
    const at = AC?.currentTime;
    [300, 250, 200, 150].forEach((f, i) => tone(f, 0.45, 'sawtooth', 0.05, 1, at + i * 0.17));
  },
};

export { audio, SFX, toggleMute, updateVolumes, syncAudio };
