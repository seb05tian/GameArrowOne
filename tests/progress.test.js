import assert from 'node:assert/strict';
import { starsFor, loadProgress, saveProgress } from '../src/progress.js';

assert.equal(starsFor(40, 100, 8, 10), 2);
assert.equal(starsFor(80, 100, 0, 0), 2);
assert.equal(starsFor(80, 100, 6, 10), 3);
const storage = new Map();
globalThis.localStorage = {
  setItem: (key, value) => storage.set(key, value),
  getItem: (key) => storage.get(key),
};
const initial = loadProgress();
initial.wave = 3;
initial.coins = 45;
initial.stars[2] = 3;
saveProgress(initial);
assert.deepEqual(loadProgress(), initial);
globalThis.localStorage.getItem = () => '{';
assert.equal(loadProgress().wave, 1);
globalThis.localStorage.setItem = () => {
  throw new Error('Almacenamiento bloqueado');
};
assert.doesNotThrow(() => saveProgress(initial));
