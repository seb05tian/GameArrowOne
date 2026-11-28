import { GROUND } from './config.js';
import { castBox } from './geometry.js';

function fieldBounds(p) {
  return { left: p.x - p.w / 2, top: p.y - p.h / 2, right: p.x + p.w / 2, bottom: p.y + p.h / 2 };
}

function solidsFor(towers, field) {
  const solids = towers.map((t) => ({ left: t.x, right: t.x + t.w, top: t.y, bottom: GROUND, kind: 'stone' }));
  for (const p of field) {
    if (p.kind === 'wood' && !p.spent) solids.push({ ...fieldBounds(p), kind: 'wood', prop: p });
  }
  return solids;
}

function floorContact(ray) {
  const depth = ray.y - GROUND;
  if (depth > 0) return { t: 0, nx: 0, ny: -1, depth };
  if (ray.dy <= 0 || depth + ray.dy < 0) return null;
  return { t: -depth / ray.dy, nx: 0, ny: -1, depth: 0 };
}

function castWorld(ray, solids, entering = false) {
  let first = floorContact(ray);
  for (const solid of solids) {
    if (solid.prop?.spent) continue;
    if (
      Math.max(ray.x, ray.x + ray.dx) < solid.left ||
      Math.min(ray.x, ray.x + ray.dx) > solid.right ||
      Math.max(ray.y, ray.y + ray.dy) < solid.top ||
      Math.min(ray.y, ray.y + ray.dy) > solid.bottom
    )
      continue;
    const hit = castBox(ray, solid.left, solid.top, solid.right, solid.bottom);
    if (!hit || hit.t >= (first?.t ?? Infinity)) continue;
    if (entering && hit.t === 0 && hit.depth === 0 && ray.dx * hit.nx + ray.dy * hit.ny >= 0) continue;
    first = { ...hit, solid };
  }
  return first;
}

export { fieldBounds, solidsFor, castWorld };
