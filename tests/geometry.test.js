import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castBox, castCapsule, castCircle } from '../src/geometry.js';

test('un barrido conserva una intersección rasante entre dos muestras de cinco píxeles', () => {
  const ray = { x: -22.5, y: 10.96, dx: 45, dy: 0 };
  const t = castCircle(ray, 0, 0, 11);
  assert.ok(t > 0.47 && t < 0.5);
  assert.equal(castCircle({ ...ray, y: 11.01 }, 0, 0, 11), Infinity);
});

test('una cápsula detecta contactos en el flanco y en sus extremos', () => {
  const a = { x: 30, y: 10 };
  const b = { x: 30, y: 40 };
  assert.equal(castCapsule({ x: 0, y: 25, dx: 80, dy: 0 }, a, b, 6), 0.3);
  assert.equal(castCapsule({ x: 30, y: -20, dx: 0, dy: 80 }, a, b, 6), 0.3);
  assert.equal(castCapsule({ x: 0, y: 0, dx: 80, dy: 0 }, a, b, 6), Infinity);
});

test('una pared fina entrega tiempo y normal aunque el punto termine al otro lado', () => {
  assert.deepEqual(castBox({ x: 0, y: 14, dx: 100, dy: 0 }, 20, 10, 21, 18), { t: 0.2, nx: -1, ny: 0, depth: 0 });
  assert.equal(castBox({ x: 0, y: 25, dx: 100, dy: 0 }, 20, 10, 21, 18), null);
});
