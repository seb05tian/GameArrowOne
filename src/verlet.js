import { PHYSICS } from './balance.js';
import { BONES, JOINTS } from './skeleton.js';
import { castWorld } from './world-collision.js';
import { clamp } from './utils.js';

const SKIN = 0.02;
const EPSILON = 1e-8;

function refreshMass(ch) {
  const area = ch.s * ch.s;
  const { masses, gearMass } = PHYSICS;
  for (let i = 0; i < ch.pts.length; i++) {
    const gear =
      i === 0 && ch.helmet > 0
        ? gearMass.helmet
        : i === 1 && ch.chest > 0
          ? gearMass.chest
          : i === 4 && ch.shieldHp > 0
            ? gearMass.shield
            : 0;
    ch.pts[i].invMass = 1 / ((masses[i] + gear) * area);
  }
}

function link(a, b, length, face) {
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  let d = Math.hypot(dx, dy);
  if (d < EPSILON) {
    dx = face * EPSILON;
    dy = 0;
    d = EPSILON;
  }
  const correction = (d - length) / (d * (a.invMass + b.invMass));
  dx *= correction;
  dy *= correction;
  a.x += dx * a.invMass;
  a.y += dy * a.invMass;
  b.x -= dx * b.invMass;
  b.y -= dy * b.invMass;
}

function rotateAround(point, pivot, angle) {
  const x = point.x - pivot.x;
  const y = point.y - pivot.y;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  point.x = pivot.x + x * c - y * s;
  point.y = pivot.y + x * s + y * c;
}

function limitBend(a, b, c, limit) {
  const abX = b.x - a.x;
  const abY = b.y - a.y;
  const bcX = c.x - b.x;
  const bcY = c.y - b.y;
  const angle = Math.atan2(abX * bcY - abY * bcX, abX * bcX + abY * bcY);
  const excess = angle - clamp(angle, -limit, limit);
  if (!excess) return;
  const im = a.invMass + c.invMass;
  rotateAround(a, b, (excess * a.invMass) / im);
  rotateAround(c, b, (-excess * c.invMass) / im);
}

function separateFromTorso(p, neck, hip, radius, side) {
  const dx = hip.x - neck.x;
  const dy = hip.y - neck.y;
  const u = ((p.x - neck.x) * dx + (p.y - neck.y) * dy) / (dx * dx + dy * dy || 1);
  if (u <= 0.16 || u >= 0.94) return;
  const x = neck.x + dx * u;
  const y = neck.y + dy * u;
  const d = Math.hypot(p.x - x, p.y - y);
  if (d >= radius) return;
  if (d < EPSILON) {
    p.x += radius * side;
  } else {
    p.x = x + ((p.x - x) * radius) / d;
    p.y = y + ((p.y - y) * radius) / d;
  }
}

function projectPoint(p, solids) {
  const ray = { x: p.safeX, y: p.safeY, dx: p.x - p.safeX, dy: p.y - p.safeY };
  for (let i = 0; i < 2; i++) {
    const hit = castWorld(ray, solids, true);
    if (!hit) {
      ray.x += ray.dx;
      ray.y += ray.dy;
      break;
    }
    const { t, nx, ny, depth } = hit;
    const inward = Math.min(0, ray.dx * nx + ray.dy * ny);
    ray.x += ray.dx * t + nx * (depth + SKIN);
    ray.y += ray.dy * t + ny * (depth + SKIN);
    ray.dx = (ray.dx - inward * nx) * (1 - t);
    ray.dy = (ray.dy - inward * ny) * (1 - t);
    if (nx) p.contactX = nx;
    if (ny) p.contactY = ny;
  }
  p.safeX = p.x = ray.x;
  p.safeY = p.y = ray.y;
}

function stepBody(ch, targets, solids, support) {
  const { pts, len, s, dead, face } = ch;
  const drag = dead ? PHYSICS.fallingDrag : PHYSICS.livingDrag;
  const maxSpeed = PHYSICS.maxSpeed;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    p.oldX = p.safeX = p.x;
    p.oldY = p.safeY = p.y;
    p.inX = clamp((p.x - p.px) * drag, -maxSpeed, maxSpeed);
    p.inY = clamp((p.y - p.py) * drag + PHYSICS.gravity, -maxSpeed, maxSpeed);
    p.contactX = p.contactY = 0;
    p.x += p.inX;
    p.y += p.inY;
    if (targets) {
      const foot = i === 8 || i === 10;
      const drive = foot ? 0.56 * Math.max(support, 0.48) : (i >= 3 && i <= 6 ? 0.39 : 0.29) * support;
      p.x += (targets[i].x - p.x) * drive;
      p.y += (targets[i].y - p.y) * drive;
    }
    projectPoint(p, solids);
  }

  for (let iteration = 0; iteration < PHYSICS.iterations; iteration++) {
    for (let i = 0; i < BONES.length; i++) {
      const [a, b] = BONES[i];
      link(pts[a], pts[b], len[i], face);
    }
    for (const [a, pivot, b, joint] of JOINTS) limitBend(pts[a], pts[pivot], pts[b], PHYSICS.bend[joint]);
    for (const i of [3, 5, 7, 9]) separateFromTorso(pts[i], pts[1], pts[2], 4.2 * s, i === 3 || i === 9 ? face : -face);
    for (const p of pts) if (p.x !== p.safeX || p.y !== p.safeY) projectPoint(p, solids);
  }

  const bounce = dead ? PHYSICS.bounce : 0;
  for (const p of pts) {
    const { contactX: nx, contactY: ny } = p;
    const vx = nx ? (p.inX * nx < -2.6 ? -p.inX * bounce : 0) : (p.x - p.oldX) * (ny ? PHYSICS.floorFriction : 1);
    const vy = ny ? (p.inY * ny < -2.6 ? -p.inY * bounce : 0) : (p.y - p.oldY) * (nx ? PHYSICS.floorFriction : 1);
    p.px = p.x - clamp(vx, -maxSpeed, maxSpeed);
    p.py = p.y - clamp(vy, -maxSpeed, maxSpeed);
  }
}

function push(point, vx, vy, strength) {
  const limit = PHYSICS.maxImpulseSpeed;
  point.px -= clamp(vx * strength * point.invMass, -limit, limit);
  point.py -= clamp(vy * strength * point.invMass, -limit, limit);
}

function pushBone(ch, hit, x, y, vx, vy, strength) {
  const [start, end] = BONES[hit.bi];
  const a = ch.pts[start];
  const b = ch.pts[end];
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const u = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0.08, 0.92);
  push(a, vx, vy, strength * (1 - u));
  push(b, vx, vy, strength * u);
}

function stepFragment(d, solids) {
  d.vy += 0.4;
  const hit = castWorld({ x: d.x, y: d.y, dx: d.vx, dy: d.vy }, solids, true);
  const t = hit?.t ?? 1;
  d.x += d.vx * t;
  d.y += d.vy * t;
  d.a += d.va;
  if (!hit) return;
  d.x += hit.nx * (hit.depth + SKIN);
  d.y += hit.ny * (hit.depth + SKIN);
  d.vx *= hit.nx ? -0.32 : 0.68;
  d.vy *= hit.ny ? -0.32 : 0.68;
  if (hit.ny && Math.abs(d.vy) < 1) d.vy = 0;
  d.va *= 0.58;
}

export { refreshMass, stepBody, push, pushBone, stepFragment };
