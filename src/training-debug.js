import { ctx } from './canvas.js';
import { W, H } from './config.js';
import { HIT_ZONES, PHYSICS } from './balance.js';
import { S } from './state.js';
import { BONES } from './skeleton.js';
import { fieldBounds, solidsFor } from './world-collision.js';
import { firstImpact } from './projectile-contact.js';
import { speedOf, gravityOf } from './combat.js';
import { selectedProjectile } from './input.js';

const PARTS = { head: 'Cabeza', torso: 'Torso', arm: 'Brazo', leg: 'Pierna', shield: 'Escudo' };
const HIT_COLORS = { head: '#ffd58b', torso: '#e6b28f', arm: '#a1e4c7', leg: '#c0ccfc' };
const MATERIALS = { body: 'Cuerpo', field: 'Objeto', stone: 'Piedra', ground: 'Suelo', bag: 'Bolsa' };

function diagram(boxes, rig) {
  for (const ch of S.chars) {
    const { pts, s } = ch;
    ctx.lineCap = 'round';
    for (let i = 0; i < BONES.length; i++) {
      const [a, b, part] = BONES[i];
      ctx.beginPath();
      if (i === 0 && boxes) ctx.arc(pts[0].x, pts[0].y, HIT_ZONES.head.radius * s, 0, Math.PI * 2);
      else {
        ctx.moveTo(pts[a].x, pts[a].y);
        ctx.lineTo(pts[b].x, pts[b].y);
      }
      if (boxes) {
        ctx.strokeStyle = HIT_COLORS[part];
        ctx.fillStyle = HIT_COLORS[part];
        ctx.globalAlpha = 0.42;
        ctx.lineWidth = HIT_ZONES[part].radius * s * 2;
        if (i === 0) ctx.fill();
        else ctx.stroke();
      }
      if (rig) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#161d2b';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(pts[a].x, pts[a].y);
        ctx.lineTo(pts[b].x, pts[b].y);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    if (boxes && ch.shield && ch.shieldHp > 0) {
      ctx.strokeStyle = '#a7e0ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(pts[4].x, pts[4].y + 4 * s, PHYSICS.shieldRadius * s, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (rig) {
      for (const p of pts) {
        ctx.fillStyle = p.contactX || p.contactY ? '#f99768' : '#fff8dd';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        if (p.contactX || p.contactY) {
          ctx.strokeStyle = '#f99768';
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + p.contactX * 12, p.y + p.contactY * 12);
          ctx.stroke();
        }
      }
    }
  }
  if (boxes) {
    ctx.strokeStyle = '#ffe1b0';
    ctx.lineWidth = 1.5;
    for (const p of S.field) {
      if (p.spent || p.falling) continue;
      const { left, top, right, bottom } = fieldBounds(p);
      ctx.strokeRect(left, top, right - left, bottom - top);
    }
  }
}

function trajectory() {
  const pl = S.chars[0];
  if (pl.dead) return;
  const type = selectedProjectile(pl);
  const power = pl.pending || pl.charge || 1;
  const c = Math.cos(pl.aim);
  const s = Math.sin(pl.aim);
  const hand = pl.pts[4];
  const speed = speedOf(power, type);
  const g = gravityOf(type);
  const ray = { x: hand.x + c * 14, y: hand.y + s * 14, dx: c * speed, dy: s * speed };
  const solids = solidsFor(S.towers, S.field);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#f9e2aa';
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.moveTo(ray.x, ray.y);
  for (let i = 0; i < 180; i++) {
    ray.dx += S.wind;
    ray.dy += g;
    const hit = firstImpact(ray, S, solids, pl, type);
    const t = hit?.t ?? 1;
    ray.x += ray.dx * t;
    ray.y += ray.dy * t;
    ctx.lineTo(ray.x, ray.y);
    if (hit || ray.x < -200 || ray.x > W + 200 || ray.y > H) break;
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTraining(boxes, rig, trace, contact) {
  if (!boxes && !rig && !trace) return;
  ctx.save();
  if (trace) trajectory();
  diagram(boxes, rig);
  if (contact && S.t - contact.t < 135) {
    const { x, y, part, kind } = contact;
    ctx.strokeStyle = '#fff2bd';
    ctx.fillStyle = '#fff2bd';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 19px Alegreya, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = '#392619';
    const label = PARTS[part] || MATERIALS[kind];
    if (label) {
      ctx.strokeText(label, x, y - 16);
      ctx.fillText(label, x, y - 16);
    }
  }
  ctx.restore();
}

export { PARTS, drawTraining };
