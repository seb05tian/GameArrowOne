import assert from 'node:assert/strict';
import { test } from 'node:test';
import { S, arena, fire, shoot, step } from './game-fixture.js';

test('una flecha rápida roza la cabeza y aplica aturdimiento temporal', () => {
  const { player, enemy } = arena();
  const head = enemy.pts[0];
  const arrow = fire(player, head.x - 22.5, head.y - 10.96, 45);
  assert.equal(arrow.state, 'body');
  assert.equal(arrow.bi, 0);
  assert.ok(enemy.hp < enemy.maxHp);
  assert.equal(enemy.stunned, true);
  assert.equal(shoot(enemy, 1, 'normal'), false);
  for (let i = 0; i < 180; i++) step();
  assert.equal(enemy.stunned, false);
  assert.equal(shoot(enemy, 1, 'normal'), true);
});

test('la primera superficie intercepta un virote aunque ambos blancos estén en el mismo paso', () => {
  const { player, enemy } = arena();
  const { x, y } = enemy.pts[0];
  const cover = { kind: 'wood', x: x - 50, y, w: 2, h: 12, hp: 1000 };
  S.field.push(cover);
  const arrow = fire(player, x - 130, y, 245, 'bolt');
  assert.equal(arrow.state, 'world');
  assert.equal(arrow.field, cover);
  assert.ok(cover.hp < 1000);
  assert.equal(enemy.hp, enemy.maxHp);
});

test('el casco desvía una flecha y se desprende al agotarse, sin aturdir con el daño absorbido', () => {
  const { player, enemy } = arena();
  enemy.helmet = 1;
  const { x, y } = enemy.pts[0];
  const arrow = fire(player, x - 25, y - 9, 42);
  assert.equal(arrow.state, 'gone');
  assert.equal(enemy.helmet, 0);
  assert.equal(enemy.stunned, false);
  assert.equal(S.debris.filter((item) => item.kind === 'helmet').length, 1);
});

test('brazos y piernas penalizan solo su acción y se recuperan', () => {
  const { player, enemy } = arena();
  const hand = enemy.pts[4];
  const foot = enemy.pts[8];
  assert.equal(fire(player, hand.x - 22, hand.y, 25).state, 'body');
  assert.ok(enemy.chargeRate < 1);
  assert.equal(enemy.dodgeScale, 1);
  assert.equal(fire(player, foot.x - 52, foot.y - 8, 70).state, 'body');
  assert.ok(enemy.dodgeScale < 1);
  assert.equal(enemy.stunned, false);
  for (let i = 0; i < 160; i++) step();
  assert.equal(enemy.chargeRate, 1);
  assert.equal(enemy.dodgeScale, 1);
});

test('un impacto al tronco desestabiliza sin empeorar la carga ni el paso', () => {
  const { player, enemy } = arena();
  const hip = enemy.pts[2];
  assert.equal(fire(player, hip.x - 25, hip.y - 12, 42).state, 'body');
  assert.ok(enemy.injuries.torso > 0 && enemy.muscle < 1);
  assert.equal(enemy.chargeRate, 1);
  assert.equal(enemy.dodgeScale, 1);
});

test('la misma flecha puede alcanzar una bolsa después de desprenderla en su recorrido', () => {
  const { player } = arena();
  player.hp = 30;
  S.ravens.push({ x: 800, y: 200, vx: 0, vy: 0, t: 0, a: 0, dead: false, bag: 'pan' });
  const arrow = { x: 800, y: 160, vx: 0, vy: 89.68, owner: player, type: 'normal', t: 0, state: 'fly' };
  S.arrows.push(arrow);
  step();
  assert.equal(S.ravens[0].dead, true);
  assert.equal(player.hp, 65);
  assert.equal(arrow.state, 'gone');
});
