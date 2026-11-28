import { S } from './state.js';
import { step } from './game.js';
import { render } from './render.js';
import { menu } from './ui.js';

/* ---------- Bucle ---------- */
let last = performance.now(),
  acc = 0;
function loop(now) {
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (S.slowT > 0) {
    S.slowT--;
    S.timeScale = 0.3;
  } else S.timeScale = 1;
  acc += dt * S.timeScale;
  let n = 0;
  while (acc >= 1 / 60 && n < 5) {
    step();
    acc -= 1 / 60;
    n++;
  }
  if (n >= 5) acc = 0;
  render();
  requestAnimationFrame(loop);
}
menu();
requestAnimationFrame(loop);
