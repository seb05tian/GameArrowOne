import { castBox, castCircle } from './geometry.js';
import { traceBody } from './skeleton.js';
import { castWorld, fieldBounds } from './world-collision.js';

function firstImpact(ray, scene, solids, owner, type) {
  const surface = castWorld(ray, solids);
  let first =
    surface &&
    (surface.solid?.prop
      ? { t: surface.t, kind: 'field', prop: surface.solid.prop }
      : { t: surface.t, kind: surface.solid ? 'stone' : 'ground' });
  for (const prop of scene.field) {
    if (prop.spent || prop.falling || prop.kind === 'wood') continue;
    if (prop.kind === 'hay' && type !== 'fire' && type !== 'pot') continue;
    const { left, top, right, bottom } = fieldBounds(prop);
    const hit = castBox(ray, left, top, right, bottom);
    if (hit && hit.t < (first?.t ?? Infinity)) first = { t: hit.t, kind: 'field', prop };
  }
  for (const bag of scene.bags) {
    if (owner.dead || bag.claimed) continue;
    const t = castCircle(ray, bag.x, bag.y, bag.radius + 5);
    if (t < (first?.t ?? Infinity)) first = { t, kind: 'bag', bag };
  }
  for (const ch of scene.chars) {
    if (ch.face === owner.face) continue;
    const hit = traceBody(ch, ray);
    if (hit && hit.t < (first?.t ?? Infinity)) first = { ...hit, kind: 'body', ch };
  }
  return first;
}

export { firstImpact };
