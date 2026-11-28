import assert from 'node:assert/strict';
import { test } from 'node:test';
import { S, BONES, arena, step } from './game-fixture.js';

const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
function stretch(ch) {
  return Math.max(...BONES.map(([a, b], i) => Math.abs(distance(ch.pts[a], ch.pts[b]) / ch.len[i] - 1)));
}

test('una pose viva queda dentro del alcance anatómico y permanece estable', () => {
  const { enemy } = arena();
  const pose = enemy.targets();
  assert.ok(distance(pose[2], pose[8]) < enemy.len[6] + enemy.len[7]);
  for (let i = 0; i < 220; i++) step();
  const rest = enemy.pts.map(({ x, y }) => ({ x, y }));
  let drift = 0;
  for (let i = 0; i < 100; i++) {
    step();
    drift = Math.max(drift, ...enemy.pts.map((p, j) => distance(p, rest[j])));
  }
  assert.ok(drift < 1, 'desplazamiento al reposo: ' + drift);
  assert.ok(stretch(enemy) < 0.15);
});

test('un impacto extremo sobre un muñeco junto a un muro se disipa sin atravesarlo', () => {
  const { enemy } = arena();
  const barricade = { kind: 'wood', x: enemy.x + 42, y: enemy.y - 36, w: 8, h: 72, hp: 800 };
  S.field.push(barricade);
  enemy.damage(enemy.maxHp);
  for (const p of enemy.pts) p.px -= 680;
  for (let i = 0; i < 320; i++) {
    step();
    for (const p of enemy.pts) {
      assert.ok([p.x, p.y, p.px, p.py].every(Number.isFinite));
      assert.ok(p.y <= 830);
    }
  }
  assert.ok(stretch(enemy) < 0.18, 'estiramiento bajo carga: ' + stretch(enemy));
  assert.ok(enemy.pts[2].x < barricade.x - barricade.w / 2, 'la barricada contiene el centro del cuerpo');
});
