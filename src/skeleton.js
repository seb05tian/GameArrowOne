import { HIT_ZONES, PHYSICS } from './balance.js';
import { castCapsule, castCircle } from './geometry.js';

// Cabeza, cuello, pelvis, codo y mano delanteros, codo y mano traseros, rodilla y pie de cada pierna.
const BONES = [
  [1, 0, 'head'],
  [1, 2, 'torso'],
  [1, 3, 'arm'],
  [3, 4, 'arm'],
  [1, 5, 'arm'],
  [5, 6, 'arm'],
  [2, 7, 'leg'],
  [7, 8, 'leg'],
  [2, 9, 'leg'],
  [9, 10, 'leg'],
];
const JOINTS = [
  [2, 1, 0, 'neck'],
  [1, 3, 4, 'elbow'],
  [1, 5, 6, 'elbow'],
  [2, 7, 8, 'knee'],
  [2, 9, 10, 'knee'],
];

function traceBody(ch, ray) {
  const { pts: p, s } = ch;
  let t = Infinity;
  let part = 'shield';
  let bi = 3;
  if (ch.shield && ch.shieldHp > 0) t = castCircle(ray, p[4].x, p[4].y + 4 * s, PHYSICS.shieldRadius * s);
  const head = castCircle(ray, p[0].x, p[0].y, HIT_ZONES.head.radius * s);
  if (head < t) {
    t = head;
    part = 'head';
    bi = 0;
  }
  for (let i = 1; i < BONES.length; i++) {
    const [a, b, region] = BONES[i];
    const u = castCapsule(ray, p[a], p[b], HIT_ZONES[region].radius * s);
    if (u < t) {
      t = u;
      part = region;
      bi = i;
    }
  }
  return t === Infinity ? null : { t, part, bi };
}

export { BONES, JOINTS, traceBody };
