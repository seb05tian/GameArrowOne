import { S } from './state.js';
import { rand } from './utils.js';

/* ---------- Efectos ---------- */
function floatText(x, y, txt, c, big) {
  S.texts.push({ x, y, txt, c: c || '#fff', life: 70, big });
}
function impact(strength, stop = 0) {
  if (S.reduced) return;
  S.shake = Math.max(S.shake, strength);
  S.hitStop = Math.max(S.hitStop, stop);
}
function burst(x, y, c, n, sp, chip = false) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      v = rand(1, sp || 5);
    S.parts.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 1,
      life: rand(18, 34),
      max: 34,
      c,
      r: rand(1.5, 3.5),
      g: 0.2,
      chip,
    });
  }
}
function feathers(x, y) {
  for (let i = 0; i < 12; i++)
    S.parts.push({
      x,
      y,
      vx: rand(-3, 3),
      vy: rand(-3, 1),
      life: rand(50, 90),
      max: 90,
      c: '#1d1d24',
      r: rand(2, 4),
      g: 0.05,
      feather: true,
    });
}

export { floatText, burst, feathers, impact };
