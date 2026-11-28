import { S } from './state.js';
import { step } from './game.js';
import { render } from './render.js';
import { menu } from './ui.js';
import { syncAudio } from './audio.js';

/* ---------- Bucle ---------- */
let last = performance.now(),
  acc = 0;
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const paused = S.state === 'paused';
  if (!paused) {
    const frozen = Math.min(dt, S.hitStop);
    S.hitStop -= frozen;
    const elapsed = dt - frozen;
    const slow = Math.min(elapsed, S.slowT);
    S.slowT -= slow;
    acc += elapsed - slow * 0.7;
    S.shake = Math.max(0, S.shake - dt * 34);
    if (S.defeated) S.zoom += (1 - S.zoom) * (1 - Math.exp(-dt * 3.4));
  }
  let n = 0;
  const monitor = S.training?.monitor();
  const simStart = monitor ? performance.now() : 0;
  while (!paused && S.hitStop === 0 && acc >= 1 / 60 && n < 5) {
    step();
    acc -= 1 / 60;
    n++;
  }
  if (n >= 5) acc = 0;
  if (monitor) S.training.frame(now, performance.now() - simStart, n);
  render();
  syncAudio();
  requestAnimationFrame(loop);
}
menu();
if (import.meta.env.DEV && new URLSearchParams(location.search).has('entrenamiento')) {
  import('./training.js').then(({ openTraining }) => openTraining());
}
requestAnimationFrame(loop);
