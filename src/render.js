import { W, H, GROUND, G, WMAX } from './config.js';
import { ctx, scale, dpr } from './canvas.js';
import { rand } from './utils.js';
import { S } from './state.js';
import { BONES } from './ragdoll.js';
import { ptr } from './input.js';
import { speedOf } from './combat.js';
import { makeTowers } from './game.js';

/* ---------- Fondo pre-calculado ---------- */
function ridge(lo, hi, step) {
  const a = [[0, H]];
  let x = -20;
  while (x <= W + 120) {
    a.push([x, rand(lo, hi)]);
    x += rand(step * 0.6, step * 1.2);
  }
  a.push([W + 120, H]);
  return a;
}
const MT1 = ridge(420, 540, 150),
  MT2 = ridge(560, 660, 110);
const PINES = Array.from({ length: 22 }, () => ({ x: rand(0, W), h: rand(40, 90) }));
const CLOUDS = Array.from({ length: 7 }, () => ({ x: rand(0, W), y: rand(60, 300), s: rand(0.6, 1.4) }));

/* ---------- Dibujo ---------- */
function poly(pts) {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
}
function castle(x, y, s, c) {
  ctx.fillStyle = c;
  const R = (a, b, w, h) => ctx.fillRect(x + a * s, y + b * s, w * s, h * s);
  R(0, -60, 120, 60);
  R(-20, -100, 30, 100);
  R(110, -100, 30, 100);
  R(45, -140, 30, 140);
  for (let i = 0; i < 6; i++) R(i * 20, -70, 10, 10);
  for (const tx of [-20, 110, 45]) {
    ctx.beginPath();
    ctx.moveTo(x + (tx - 4) * s, y + (tx === 45 ? -140 : -100) * s);
    ctx.lineTo(x + (tx + 15) * s, y + (tx === 45 ? -175 : -130) * s);
    ctx.lineTo(x + (tx + 34) * s, y + (tx === 45 ? -140 : -100) * s);
    ctx.fill();
  }
}
function drawBG() {
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  g.addColorStop(0, '#26406b');
  g.addColorStop(0.5, '#b9735a');
  g.addColorStop(1, '#f2c27a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const sg = ctx.createRadialGradient(990, 500, 10, 990, 500, 200);
  sg.addColorStop(0, 'rgba(255,236,180,.95)');
  sg.addColorStop(0.3, 'rgba(255,214,140,.5)');
  sg.addColorStop(1, 'rgba(255,200,120,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(700, 250, 600, 500);
  ctx.fillStyle = '#ffe9b8';
  ctx.beginPath();
  ctx.arc(990, 500, 56, 0, 7);
  ctx.fill();
  for (const c of CLOUDS) {
    ctx.fillStyle = 'rgba(255,236,220,.45)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 70 * c.s, 18 * c.s, 0, 0, 7);
    ctx.ellipse(c.x + 40 * c.s, c.y - 10 * c.s, 45 * c.s, 16 * c.s, 0, 0, 7);
    ctx.ellipse(c.x - 35 * c.s, c.y - 6 * c.s, 40 * c.s, 14 * c.s, 0, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#6d5872';
  poly(MT1);
  castle(700, 505, 1, '#5b4963');
  ctx.fillStyle = '#4a4250';
  poly(MT2);
  ctx.fillStyle = '#2f3a24';
  for (const p of PINES) {
    ctx.beginPath();
    ctx.moveTo(p.x - p.h * 0.28, GROUND);
    ctx.lineTo(p.x, GROUND - p.h);
    ctx.lineTo(p.x + p.h * 0.28, GROUND);
    ctx.fill();
  }
  ctx.fillStyle = '#4a5d2c';
  ctx.fillRect(0, GROUND, W, H - GROUND);
  ctx.fillStyle = '#62803a';
  ctx.fillRect(0, GROUND, W, 6);
}
function drawTower(t, i, team) {
  const h = GROUND - t.y;
  ctx.fillStyle = '#867b6c';
  ctx.fillRect(t.x, t.y, t.w, h);
  ctx.fillStyle = 'rgba(0,0,0,.2)';
  ctx.fillRect(t.x + t.w * 0.68, t.y, t.w * 0.32, h);
  ctx.fillStyle = 'rgba(255,240,210,.12)';
  ctx.fillRect(t.x, t.y, 6, h);
  ctx.strokeStyle = 'rgba(40,30,25,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let y = t.y + 20, r = 0; y < GROUND; y += 20, r++) {
    ctx.moveTo(t.x, y);
    ctx.lineTo(t.x + t.w, y);
    for (let x = t.x + (r % 2 ? 10 : 30); x < t.x + t.w; x += 40) {
      ctx.moveTo(x, y - 20);
      ctx.lineTo(x, y);
    }
  }
  ctx.stroke();
  ctx.fillStyle = '#6b6155';
  ctx.fillRect(t.x - 8, t.y, t.w + 16, 10);
  ctx.fillStyle = '#867b6c';
  ctx.fillRect(t.x - 8, t.y - 16, 22, 16);
  ctx.fillRect(t.x + t.w - 14, t.y - 16, 22, 16);
  ctx.fillStyle = '#21180f';
  ctx.fillRect(t.x + t.w / 2 - 4, t.y + 70, 8, 34);
  // estandarte que indica el viento
  const px = i === 0 ? t.x - 2 : t.x + t.w + 2,
    py = t.y - 16,
    top = py - 104,
    w = S.wind / WMAX,
    dir = Math.abs(w) < 0.06 ? 0 : Math.sign(w),
    len = 22 + Math.abs(w) * 62;
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(px, py);
  ctx.lineTo(px, top - 6);
  ctx.stroke();
  ctx.fillStyle = team.color;
  if (!dir) {
    ctx.fillRect(px + 2, top, 16, 42);
    ctx.fillStyle = team.accent;
    ctx.fillRect(px + 7, top, 5, 42);
  } else {
    const amp = 2 + Math.abs(w) * 4;
    ctx.beginPath();
    ctx.moveTo(px, top);
    for (let k = 0; k <= 10; k++)
      ctx.lineTo(px + (dir * len * k) / 10, top + (Math.sin(S.t * 0.18 - k * 0.9) * amp * k) / 10);
    ctx.lineTo(px + dir * len * 0.85, top + 14 + Math.sin(S.t * 0.18 - 9) * amp);
    for (let k = 10; k >= 0; k--)
      ctx.lineTo(px + (dir * len * k) / 10, top + 28 + (Math.sin(S.t * 0.18 - k * 0.9) * amp * k) / 10);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = team.accent;
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let k = 0; k <= 8; k++)
      ctx.lineTo(px + (dir * len * k) / 10, top + 14 + (Math.sin(S.t * 0.18 - k * 0.9) * amp * k) / 10);
    ctx.stroke();
  }
}
function shieldShape(x, y, sc, ang, color, accent, dmg) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(sc, sc);
  ctx.beginPath();
  ctx.moveTo(-12, -14);
  ctx.lineTo(12, -14);
  ctx.lineTo(12, 0);
  ctx.quadraticCurveTo(12, 12, 0, 19);
  ctx.quadraticCurveTo(-12, 12, -12, 0);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-14, 4);
  ctx.lineTo(0, -6);
  ctx.lineTo(14, 4);
  ctx.lineTo(14, 10);
  ctx.lineTo(0, 0);
  ctx.lineTo(-14, 10);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#231a14';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  if (dmg) {
    ctx.strokeStyle = 'rgba(20,10,5,.8)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(1, -4);
    ctx.lineTo(-3, 4);
    if (dmg > 1) {
      ctx.moveTo(8, -8);
      ctx.lineTo(3, 2);
      ctx.lineTo(7, 10);
    }
    ctx.stroke();
  }
  ctx.restore();
}
function helm(x, y, ang, s, boss, cracked, face) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s * (face || 1), s);
  ctx.fillStyle = boss ? '#2b2b31' : '#a2a9b1';
  ctx.strokeStyle = boss ? '#000' : '#4f565e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-11, 12);
  ctx.lineTo(-11, -4);
  ctx.quadraticCurveTo(-11, -13, 0, -13);
  ctx.quadraticCurveTo(11, -13, 11, -4);
  ctx.lineTo(11, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#120c08';
  ctx.fillRect(1, -3, 11, 3);
  ctx.fillStyle = boss ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.35)';
  ctx.fillRect(-8, -9, 3, 16);
  if (boss) {
    ctx.fillStyle = '#b0201a';
    ctx.beginPath();
    ctx.moveTo(-2, -13);
    ctx.quadraticCurveTo(-18, -30, -22, -8);
    ctx.quadraticCurveTo(-12, -18, -2, -11);
    ctx.fill();
  }
  if (cracked) {
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-3, -13);
    ctx.lineTo(-6, -5);
    ctx.lineTo(-2, 2);
    ctx.stroke();
  }
  ctx.restore();
}
function arrowShape(x, y, a, type, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.strokeStyle = '#6b4a2a';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-34, 0);
  ctx.stroke();
  ctx.fillStyle = type === 'fire' ? '#ff7a1a' : type === 'pierce' ? '#d9dee4' : '#5b5f66';
  ctx.beginPath();
  if (type === 'pierce') {
    ctx.moveTo(5, 0);
    ctx.lineTo(-6, -3);
    ctx.lineTo(-6, 3);
  } else {
    ctx.moveTo(3, 0);
    ctx.lineTo(-5, -4.5);
    ctx.lineTo(-5, 4.5);
  }
  ctx.fill();
  ctx.fillStyle = type === 'fire' ? '#ffcf5a' : '#e9e1cf';
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.lineTo(-36, -5);
  ctx.lineTo(-34, 0);
  ctx.lineTo(-36, 5);
  ctx.fill();
  ctx.restore();
}
function limb(a, b, c) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
}
function drawChar(ch) {
  const P = ch.pts,
    s = ch.s,
    f = ch.face;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const tx = P[2].x - P[1].x,
    ty = P[2].y - P[1].y,
    tl = Math.hypot(tx, ty) || 1,
    ux = tx / tl,
    uy = ty / tl,
    nx = -uy,
    ny = ux;
  if (ch.shieldHp > 0 && !ch.shield)
    shieldShape(
      P[1].x - f * 8 * s + ux * 16 * s,
      P[1].y + uy * 16 * s,
      s * 0.8,
      Math.atan2(uy, ux) - Math.PI / 2,
      ch.color,
      ch.accent,
      0,
    );
  ctx.lineWidth = 6 * s;
  ctx.strokeStyle = '#3a2c22';
  limb(P[1], P[5], P[6]);
  ctx.strokeStyle = '#231a14';
  limb(P[2], P[7], P[8]);
  limb(P[2], P[9], P[10]);
  // túnica heráldica
  const sk = 6 * s;
  ctx.fillStyle = ch.flash > 0 ? '#ffffff' : ch.color;
  ctx.strokeStyle = '#231a14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(P[1].x + nx * 7 * s, P[1].y + ny * 7 * s);
  ctx.lineTo(P[2].x + nx * 11 * s + ux * sk, P[2].y + ny * 11 * s + uy * sk);
  ctx.lineTo(P[2].x - nx * 11 * s + ux * sk, P[2].y - ny * 11 * s + uy * sk);
  ctx.lineTo(P[1].x - nx * 7 * s, P[1].y - ny * 7 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const mx = P[1].x + tx * 0.55,
    my = P[1].y + ty * 0.55;
  if (ch.chest > 0) {
    ctx.fillStyle = ch.boss ? '#34343a' : '#aab1b9';
    ctx.strokeStyle = ch.boss ? '#000' : '#59606a';
    ctx.beginPath();
    ctx.moveTo(P[1].x + nx * 8.5 * s, P[1].y + ny * 8.5 * s);
    ctx.lineTo(mx + nx * 9 * s, my + ny * 9 * s);
    ctx.quadraticCurveTo(mx + ux * 5 * s, my + uy * 5 * s, mx - nx * 9 * s, my - ny * 9 * s);
    ctx.lineTo(P[1].x - nx * 8.5 * s, P[1].y - ny * 8.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (ch.chest < ch.chestMax) {
      ctx.strokeStyle = '#111';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(P[1].x + tx * 0.15, P[1].y + ty * 0.15);
      ctx.lineTo(P[1].x + tx * 0.3 + nx * 4, P[1].y + ty * 0.3 + ny * 4);
      ctx.lineTo(P[1].x + tx * 0.45, P[1].y + ty * 0.45);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = ch.accent;
    ctx.beginPath();
    ctx.moveTo(mx - ux * 8 * s, my - uy * 8 * s);
    ctx.lineTo(mx + nx * 5 * s, my + ny * 5 * s);
    ctx.lineTo(mx + ux * 8 * s, my + uy * 8 * s);
    ctx.lineTo(mx - nx * 5 * s, my - ny * 5 * s);
    ctx.fill();
  }
  // cabeza
  const ha = Math.atan2(P[0].y - P[1].y, P[0].x - P[1].x) + Math.PI / 2;
  ctx.fillStyle = ch.flash > 0 ? '#fff' : '#e8c9a0';
  ctx.strokeStyle = '#231a14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(P[0].x, P[0].y, 10 * s, 0, 7);
  ctx.fill();
  ctx.stroke();
  if (ch.helmet > 0) helm(P[0].x, P[0].y, ha, s, ch.boss, ch.helmet < ch.helmetMax, f);
  else {
    ctx.fillStyle = '#231a14';
    if (ch.dead) {
      ctx.font = `bold ${9 * s}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('x', P[0].x + f * 4 * s, P[0].y + 2 * s);
    } else {
      ctx.beginPath();
      ctx.arc(P[0].x + f * 4.5 * s, P[0].y - 1 * s, 1.6 * s, 0, 7);
      ctx.fill();
    }
  }
  // brazo delantero, arco y flecha
  ctx.lineWidth = 6 * s;
  ctx.strokeStyle = '#231a14';
  limb(P[1], P[3], P[4]);
  if (!ch.shield) {
    const th = Math.atan2(P[4].y - P[3].y, P[4].x - P[3].x),
      cx = P[4].x - Math.cos(th) * 14 * s,
      cy = P[4].y - Math.sin(th) * 14 * s,
      R = 22 * s;
    ctx.strokeStyle = '#6b3f1f';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, R, th - 1.05, th + 1.05);
    ctx.stroke();
    const t1 = { x: cx + Math.cos(th - 1.05) * R, y: cy + Math.sin(th - 1.05) * R },
      t2 = { x: cx + Math.cos(th + 1.05) * R, y: cy + Math.sin(th + 1.05) * R };
    ctx.strokeStyle = '#efe6d2';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(t1.x, t1.y);
    if (ch.draw > 0.03 && !ch.dead) ctx.lineTo(P[6].x, P[6].y);
    ctx.lineTo(t2.x, t2.y);
    ctx.stroke();
    if (ch.draw > 0.05 && !ch.dead) {
      const a = Math.atan2(P[4].y - P[6].y, P[4].x - P[6].x);
      const type = ch.ctrl === 'mouse' ? S.cur : ch.ai && ch.ctrl === 'ai' ? ch.ai.type : 'normal';
      arrowShape(P[6].x + Math.cos(a) * 34, P[6].y + Math.sin(a) * 34, a, type);
    }
  } else
    shieldShape(
      P[4].x,
      P[4].y + 4 * s,
      s * 1.05,
      0,
      ch.color,
      ch.accent,
      isFinite(ch.shieldMax) ? ch.shieldMax - ch.shieldHp : 0,
    );
}
function drawRaven(r) {
  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.a);
  const d = Math.sign(r.vx) || 1,
    fl = r.dead ? 0 : Math.sin(r.t * 0.35) * 10;
  if (!r.dead) {
    ctx.strokeStyle = '#5a3a1a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, 16);
    ctx.stroke();
    ctx.fillStyle = r.bag === 'pan' ? '#b07a3c' : r.bag === 'pocion' ? '#3d8fe0' : '#e8b628';
    ctx.beginPath();
    ctx.arc(0, 22, 8, 0, 7);
    ctx.fill();
    ctx.strokeStyle = '#2a1a0a';
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.bag === 'pan' ? 'P' : r.bag === 'pocion' ? 'E' : '$', 0, 26);
  }
  ctx.fillStyle = '#16161c';
  ctx.beginPath();
  ctx.ellipse(0, 0, 15, 7, 0, 0, 7);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(d * 13, -3, 6, 0, 7);
  ctx.fill();
  ctx.fillStyle = '#d9a52a';
  ctx.beginPath();
  ctx.moveTo(d * 18, -4);
  ctx.lineTo(d * 26, -2);
  ctx.lineTo(d * 18, 0);
  ctx.fill();
  ctx.fillStyle = '#16161c';
  ctx.beginPath();
  ctx.moveTo(-4, -2);
  ctx.lineTo(-d * 4, -18 - fl);
  ctx.lineTo(8, -2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-d * 14, 0);
  ctx.lineTo(-d * 24, -5);
  ctx.lineTo(-d * 22, 5);
  ctx.fill();
  ctx.restore();
}
function drawDebris(d) {
  const al = Math.min(1, d.life / 60);
  ctx.save();
  ctx.globalAlpha = al;
  if (d.kind === 'arrow') {
    ctx.restore();
    arrowShape(d.x, d.y, d.a, d.type, al);
    return;
  }
  if (d.kind === 'helmet') {
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = al;
    helm(d.x, d.y - 10 * d.s, d.a, d.s, d.boss, true, 1);
    ctx.restore();
    return;
  }
  if (d.kind === 'shield') {
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = al;
    shieldShape(d.x, d.y - 12 * d.s, d.s, d.a, d.color, d.accent, 2);
    ctx.restore();
    return;
  }
  ctx.translate(d.x, d.y - 8 * d.s);
  ctx.rotate(d.a);
  ctx.scale(d.s, d.s);
  ctx.fillStyle = d.boss ? '#34343a' : '#aab1b9';
  ctx.strokeStyle = '#59606a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, -10);
  ctx.lineTo(10, -10);
  ctx.lineTo(9, 6);
  ctx.quadraticCurveTo(0, 12, -9, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
function bars(ch, x, right) {
  const w = 330,
    x0 = right ? x - w : x;
  ctx.fillStyle = 'rgba(40,25,12,.55)';
  ctx.fillRect(x0, 14, w, 74);
  ctx.strokeStyle = '#c9a970';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, 14, w, 74);
  ctx.fillStyle = '#f6e7c6';
  ctx.font = '22px MedievalSharp, Georgia, serif';
  ctx.textAlign = right ? 'right' : 'left';
  ctx.fillText(ch.name, right ? x - 12 : x + 12, 40);
  const bx = x0 + 12;
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(bx, 48, w - 24, 14);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(bx, 48, ((w - 24) * ch.hp) / ch.maxHp, 14);
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(bx, 66, w - 24, 8);
  ctx.fillStyle = ch.tired ? '#7a8a9a' : '#6fbf4a';
  ctx.fillRect(bx, 66, ((w - 24) * ch.stam) / ch.maxStam, 8);
  ctx.font = '13px Alegreya, Georgia, serif';
  ctx.fillStyle = '#f6e7c6';
  const arm = [];
  if (ch.helmetMax) arm.push('Casco ' + '●'.repeat(ch.helmet) + '○'.repeat(ch.helmetMax - ch.helmet));
  if (ch.chestMax) arm.push('Peto ' + '●'.repeat(ch.chest) + '○'.repeat(ch.chestMax - ch.chest));
  if (isFinite(ch.shieldMax) && ch.shieldMax)
    arm.push('Escudo ' + '●'.repeat(ch.shieldHp) + '○'.repeat(ch.shieldMax - ch.shieldHp));
  ctx.fillText(arm.join('   ') || ' ', right ? x - 12 : x + 12, 85);
}
function drawHUD() {
  const [a, b] = S.chars;
  if (!a) return;
  bars(a, 20, false);
  bars(b, W - 20, true);
  ctx.fillStyle = 'rgba(40,25,12,.55)';
  ctx.fillRect(W / 2 - 120, 14, 240, 74);
  ctx.strokeStyle = '#c9a970';
  ctx.strokeRect(W / 2 - 120, 14, 240, 74);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6e7c6';
  ctx.font = '16px MedievalSharp, Georgia, serif';
  const str = Math.round((Math.abs(S.wind) / WMAX) * 10);
  ctx.fillText('Viento ' + str, W / 2, 36);
  const L = 8 + (Math.abs(S.wind) / WMAX) * 80,
    dir = Math.sign(S.wind) || 1;
  ctx.strokeStyle = '#bfe3ff';
  ctx.fillStyle = '#bfe3ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(W / 2 - (dir * L) / 2, 50);
  ctx.lineTo(W / 2 + (dir * L) / 2, 50);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 + dir * (L / 2 + 10), 50);
  ctx.lineTo(W / 2 + (dir * L) / 2, 43);
  ctx.lineTo(W / 2 + (dir * L) / 2, 57);
  ctx.fill();
  ctx.fillStyle = '#f6e7c6';
  ctx.font = '15px Alegreya, Georgia, serif';
  ctx.fillText(
    S.mode === 'campaign' ? `Batalla ${S.wave}   ·   Oro ${S.coins}` : `J1 ${S.score[0]} – ${S.score[1]} J2`,
    W / 2,
    78,
  );
  for (const ch of S.chars)
    if (ch.ctrl === 'p1' || ch.ctrl === 'p2') {
      if (!ch.dead) {
        const n = ch.pts[1];
        ctx.save();
        ctx.globalAlpha = 0.6;
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(n.x, n.y);
        ctx.lineTo(n.x + Math.cos(ch.aim) * 90, n.y + Math.sin(ch.aim) * 90);
        ctx.stroke();
        ctx.restore();
        if (ch.charge > 0) {
          ctx.fillStyle = 'rgba(0,0,0,.5)';
          ctx.fillRect(ch.x - 30, ch.y + 14, 60, 8);
          ctx.fillStyle = '#f2c230';
          ctx.fillRect(ch.x - 30, ch.y + 14, 60 * ch.charge, 8);
        }
      }
    }
  if (S.bannerT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, S.bannerT / 30);
    ctx.font = '44px MedievalSharp, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#2a1a10';
    ctx.strokeText(S.banner, W / 2, 300);
    ctx.fillStyle = '#f6e7c6';
    ctx.fillText(S.banner, W / 2, 300);
    ctx.restore();
  }
}
function drawAimGuide() {
  const pl = S.chars[0];
  if (!pl || pl.ctrl !== 'mouse' || !ptr.down || pl.pending <= 0.05 || pl.dead) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ptr.sx, ptr.sy);
  ctx.lineTo(ptr.x, ptr.y);
  ctx.stroke();
  const sp = speedOf(pl.pending),
    a = pl.aim,
    h = pl.pts[4];
  let x = h.x + Math.cos(a) * 14,
    y = h.y + Math.sin(a) * 14,
    vx = Math.cos(a) * sp,
    vy = Math.sin(a) * sp;
  for (let i = 0; i < 26; i++) {
    vy += G;
    x += vx;
    y += vy;
    if (i % 2 === 0) {
      ctx.fillStyle = `rgba(255,250,230,${0.85 - i / 30})`;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, 7);
      ctx.fill();
    }
  }
  ctx.restore();
}
function render() {
  ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
  drawBG();
  const teams = S.chars.length
    ? S.chars
    : [
        { color: '#2b4f9e', accent: '#f2c230' },
        { color: '#9b2a1f', accent: '#e8e0d0' },
      ];
  if (!S.towers.length) makeTowers(false);
  S.towers.forEach((t, i) => drawTower(t, i, teams[i] || teams[0]));
  for (const ar of S.arrows)
    if (ar.state === 'world') arrowShape(ar.x, ar.y, ar.ang, ar.type, Math.min(1, (900 - ar.t) / 60));
  for (const d of S.debris) drawDebris(d);
  for (const ch of S.chars) drawChar(ch);
  for (const ar of S.arrows)
    if (ar.state === 'body') {
      const b = BONES[ar.bi],
        a = ar.ch.pts[b[0]],
        c = ar.ch.pts[b[1]],
        th = Math.atan2(c.y - a.y, c.x - a.x);
      arrowShape(
        a.x + ar.lx * Math.cos(th) - ar.ly * Math.sin(th),
        a.y + ar.lx * Math.sin(th) + ar.ly * Math.cos(th),
        ar.rel + th,
        ar.type,
      );
    }
  for (const ar of S.arrows) if (ar.state === 'fly') arrowShape(ar.x, ar.y, ar.ang, ar.type);
  for (const r of S.ravens) drawRaven(r);
  for (const p of S.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.c;
    ctx.beginPath();
    if (p.feather) ctx.ellipse(p.x, p.y, p.r * 1.8, p.r * 0.6, p.life * 0.1, 0, 7);
    else ctx.arc(p.x, p.y, p.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawAimGuide();
  for (const t of S.texts) {
    ctx.globalAlpha = Math.min(1, t.life / 25);
    ctx.font = t.big ? '24px MedievalSharp, Georgia, serif' : 'bold 20px Alegreya, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1a100a';
    ctx.strokeText(t.txt, t.x, t.y);
    ctx.fillStyle = t.c;
    ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  if (S.state !== 'menu') drawHUD();
}

export { CLOUDS, render };
