import { W, H, GROUND, WMAX } from './config.js';
import { FIELD, HIT_ZONES } from './balance.js';
import { ctx, scale, dpr } from './canvas.js';
import { rand } from './utils.js';
import { S } from './state.js';
import { BONES } from './ragdoll.js';
import { ptr, selectedProjectile } from './input.js';
import { gravityOf, speedOf } from './combat.js';
import { makeTowers } from './game.js';

/* ---------- Fondo pre-calculado ---------- */
function ridge(lo, hi, step) {
  const path = new Path2D();
  path.moveTo(-170, H);
  let x = -170;
  while (x <= W + 260) {
    path.lineTo(x, rand(lo, hi));
    x += rand(step * 0.6, step * 1.2);
  }
  path.lineTo(x, H);
  path.closePath();
  return path;
}
const MT1 = ridge(420, 540, 150),
  MT2 = ridge(560, 660, 110);
const PINES = Array.from({ length: 32 }, () => ({ x: rand(-70, W + 70), h: rand(40, 140) }));
const CLOUDS = Array.from({ length: 7 }, () => ({ x: rand(0, W), y: rand(60, 300), s: rand(0.6, 1.4) }));
const STARS = Array.from({ length: 68 }, () => [rand(0, W), rand(22, 440), rand(0.7, 2.2)]);
const LIGHT = [
  {
    sky: ['#3a456e', '#d08e8b', '#f8d498'],
    sun: [400, 500],
    disk: '#fff0c9',
    cloud: '#f4c3b2',
    land: ['#8b7086', '#65576c', '#3c414b', '#384732'],
  },
  {
    sky: ['#407899', '#84b7bb', '#e4d4a0'],
    sun: [1010, 230],
    disk: '#fff5d0',
    cloud: '#f3ead6',
    land: ['#789ca3', '#537c7a', '#36584d', '#425a37'],
  },
  {
    sky: ['#262b55', '#ab645c', '#eebb72'],
    sun: [1130, 510],
    disk: '#ffe4ae',
    cloud: '#ffcdb0',
    land: ['#795875', '#574259', '#313742', '#393e29'],
  },
  {
    sky: ['#10172e', '#262846', '#625269'],
    sun: [1110, 225],
    disk: '#c9d9e6',
    cloud: '#746981',
    land: ['#3b3f5e', '#2c324b', '#202b35', '#272e34'],
  },
];

/* ---------- Dibujo ---------- */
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
function scenery(color) {
  if (S.region === 'forest') {
    ctx.fillStyle = color;
    for (const p of PINES) {
      const y = 610 + (p.x % 60);
      ctx.fillRect(p.x - 4, y - p.h, 8, p.h);
      ctx.beginPath();
      ctx.moveTo(p.x, y - p.h * 1.65);
      ctx.lineTo(p.x + p.h * 0.36, y - p.h * 0.42);
      ctx.lineTo(p.x - p.h * 0.36, y - p.h * 0.42);
      ctx.fill();
    }
  } else if (S.region === 'village') {
    ctx.fillStyle = color;
    for (let i = 0; i < 8; i++) {
      const x = 450 + i * 89;
      const y = 512 + (i % 3) * 21;
      ctx.fillRect(x - 25, y, 50, 700 - y);
      ctx.beginPath();
      ctx.moveTo(x - 32, y + 3);
      ctx.lineTo(x, y - 27);
      ctx.lineTo(x + 32, y + 3);
      ctx.fill();
      ctx.fillRect(x + 15, y - 21, 7, 20);
    }
  } else if (S.region === 'fortress') {
    ctx.fillStyle = color;
    ctx.fillRect(375, 480, 840, 140);
    for (let x = 380; x < 1210; x += 28) ctx.fillRect(x, 467, 14, 16);
    castle(430, 540, 0.82, color);
    castle(1040, 540, 0.82, color);
  } else {
    castle(674, 518, S.region === 'castle' ? 2.15 : 1.6, color);
  }
}
function drawBG(light, drift) {
  const night = light === LIGHT[3];
  const g = ctx.createLinearGradient(0, 0, 0, GROUND);
  light.sky.forEach((color, i) => g.addColorStop(i * 0.5, color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  if (night) {
    ctx.fillStyle = '#d4d7e2';
    for (const [x, y, r] of STARS) ctx.fillRect(x, y, r, r);
  }
  const [sx, sy] = light.sun;
  const sg = ctx.createRadialGradient(sx, sy, 16, sx, sy, 270);
  sg.addColorStop(0, light.disk);
  sg.addColorStop(1, light.disk + '00');
  ctx.fillStyle = sg;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(sx - 270, sy - 270, 540, 540);
  ctx.globalAlpha = 1;
  ctx.fillStyle = light.disk;
  ctx.beginPath();
  ctx.arc(sx, sy, night ? 31 : 53, 0, 7);
  ctx.fill();
  ctx.globalAlpha = 0.39;
  ctx.fillStyle = light.cloud;
  for (const c of CLOUDS) {
    const x = c.x + drift * 0.15;
    ctx.beginPath();
    ctx.ellipse(x, c.y, 83 * c.s, 13 * c.s, 0, 0, 7);
    ctx.ellipse(x + 42 * c.s, c.y - 8 * c.s, 51 * c.s, 11 * c.s, 0, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.save();
  ctx.translate(drift * 0.32, 0);
  ctx.fillStyle = light.land[0];
  ctx.fill(MT1);
  scenery(light.land[1]);
  ctx.translate(drift * 0.35, 0);
  ctx.fillStyle = light.land[1];
  ctx.fill(MT2);
  ctx.translate(drift * 0.22, 0);
  ctx.fillStyle = light.land[2];
  for (const p of PINES) {
    ctx.beginPath();
    const base = GROUND - 14;
    ctx.moveTo(p.x - p.h * 0.3, base);
    ctx.lineTo(p.x - p.h * 0.1, base - p.h * 0.44);
    ctx.lineTo(p.x - p.h * 0.17, base - p.h * 0.38);
    ctx.lineTo(p.x, base - p.h);
    ctx.lineTo(p.x + p.h * 0.22, base - p.h * 0.35);
    ctx.lineTo(p.x + p.h * 0.12, base - p.h * 0.42);
    ctx.lineTo(p.x + p.h * 0.29, base);
    ctx.fill();
  }
  ctx.fillRect(-170, GROUND - 14, W + 340, 15);
  ctx.restore();
}
function torch(x, y) {
  const flicker = S.reduced ? 0 : Math.sin(S.t * 0.42 + x) * 3;
  const glow = ctx.createRadialGradient(x, y, 3, x, y, 106 + flicker);
  glow.addColorStop(0, '#ffad5a9c');
  glow.addColorStop(0.5, '#ea8c3c49');
  glow.addColorStop(1, '#cb642000');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 110, y - 110, 220, 220);
  ctx.fillStyle = '#2f211e';
  ctx.fillRect(x - 3, y, 6, 21);
  ctx.fillStyle = '#ff9b4a';
  ctx.beginPath();
  ctx.moveTo(x - 7, y + 2);
  ctx.quadraticCurveTo(x - 10, y - 5, x + flicker, y - 20);
  ctx.quadraticCurveTo(x + 12, y - 5, x + 7, y + 2);
  ctx.fill();
  ctx.fillStyle = '#ffe09c';
  ctx.fillRect(x - 2, y - 8, 4, 10);
}
function drawTower(t, i, team, night) {
  const h = GROUND - t.y;
  const stone = night ? '#5a566a' : '#867b6c';
  ctx.fillStyle = stone;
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
  ctx.fillStyle = stone;
  ctx.fillRect(t.x - 8, t.y - 16, 22, 16);
  ctx.fillRect(t.x + t.w - 14, t.y - 16, 22, 16);
  ctx.fillStyle = '#21180f';
  ctx.fillRect(t.x + t.w / 2 - 4, t.y + 70, 8, 34);
  if (night) torch(t.x + t.w * (i === 0 ? 0.78 : 0.22), t.y + 42);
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
function helm(x, y, ang, s, boss, cracked, face, look) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(s * (face || 1), s);
  ctx.fillStyle = boss
    ? '#2b2b31'
    : look === 6
      ? '#657786'
      : look === 5
        ? '#aaa48a'
        : look === 1
          ? '#87999b'
          : look === 3
            ? '#b0a496'
            : '#a2a9b1';
  ctx.strokeStyle = boss ? '#000' : '#4f565e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  const wide = look === 2 || look === 6;
  ctx.moveTo(wide ? -15 : -11, 12);
  ctx.lineTo(-11, -4);
  if (look === 3) {
    ctx.lineTo(0, -21);
    ctx.lineTo(11, -4);
  } else if (look === 6) {
    ctx.lineTo(-8, -15);
    ctx.lineTo(8, -15);
    ctx.lineTo(11, -4);
  } else {
    ctx.quadraticCurveTo(-11, -13, 0, -13);
    ctx.quadraticCurveTo(11, -13, 11, -4);
  }
  ctx.lineTo(wide ? 15 : 11, look === 1 || look === 5 ? 4 : 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#120c08';
  ctx.fillRect(1, -3, 11, 3);
  if (look === 1) {
    ctx.fillStyle = '#87999b';
    ctx.fillRect(8, -5, 4, 14);
  }
  if (look === 2) {
    ctx.strokeStyle = '#6b777f';
    ctx.beginPath();
    ctx.moveTo(-15, 3);
    ctx.lineTo(15, 3);
    ctx.stroke();
  }
  if (look === 5) {
    ctx.fillStyle = '#6c684e';
    ctx.fillRect(-17, -6, 36, 4);
  }
  if (look === 6) {
    ctx.fillStyle = '#282b34';
    for (let i = 2; i <= 8; i += 3) ctx.fillRect(i, 3, 1.4, 5);
  }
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
function trail(ar) {
  const length = Math.min(96, ar.t * 13);
  const ux = Math.cos(ar.ang),
    uy = Math.sin(ar.ang);
  const tailX = ar.x - ux * length,
    tailY = ar.y - uy * length;
  const color = { fire: '#ff9c43', pierce: '#a4e7f6', triple: '#e6d28a' }[ar.type];
  const g = ctx.createLinearGradient(tailX, tailY, ar.x, ar.y);
  g.addColorStop(0, (color || '#f3e0bc') + '00');
  g.addColorStop(1, (color || '#f3e0bc') + 'b0');
  ctx.strokeStyle = g;
  ctx.lineWidth = color ? 3 : 1.5;
  ctx.beginPath();
  ctx.moveTo(tailX, tailY + 5);
  ctx.quadraticCurveTo(ar.x - ux * length * 0.5, ar.y - uy * length * 0.5, ar.x, ar.y);
  if (color && !S.reduced) {
    ctx.globalAlpha = 0.21;
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.lineWidth = 3;
  }
  ctx.stroke();
}
function arrowShape(x, y, a, type, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  ctx.translate(x, y);
  ctx.rotate(a);
  if (type === 'pot') {
    potShape();
    ctx.restore();
    return;
  }
  if (type === 'bolt') ctx.scale(0.72, 1.2);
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
function potShape() {
  ctx.fillStyle = '#b96440';
  ctx.strokeStyle = '#46291e';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 1, 10, 12, 0, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#773723';
  ctx.fillRect(-6, -12, 12, 5);
  ctx.fillStyle = '#ffd18c';
  ctx.fillRect(-2, -15, 4, 5);
}
function limb(a, b, c) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.stroke();
}
function drawChar(ch) {
  const breath = !S.reduced && !ch.dead && ch.draw < 0.05 ? Math.sin(S.t * 0.055 + ch.x * 0.013) * 1.65 : 0;
  const P = breath ? ch.pts.map((p, i) => (i < 7 ? { x: p.x, y: p.y + breath } : p)) : ch.pts,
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
  if (ch.boss) {
    const { x, y } = P[1];
    const drift = (1 + S.wind * 21) * 20;
    const wave = S.reduced ? 0 : Math.sin(S.t * 0.14 + x) * (5 + Math.abs(S.wind) * 80);
    ctx.fillStyle = '#672b37';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + drift, y + 15, x + drift + wave, y + 76);
    ctx.quadraticCurveTo(x + 4, y + 63 + wave, P[2].x - 6, P[2].y);
    ctx.fill();
    ctx.strokeStyle = '#ab554e';
    ctx.lineWidth = 1.4 * s;
    ctx.stroke();
  }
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
  const shoulder = (ch.look === 6 ? 13 : ch.look === 3 ? 11 : ch.look === 2 ? 9 : 7) * s;
  const tunic = ctx.createLinearGradient(P[1].x + nx * shoulder, P[1].y + ny * shoulder, P[2].x, P[2].y);
  tunic.addColorStop(0, ch.color);
  tunic.addColorStop(0.56, ch.color);
  tunic.addColorStop(1, '#27202e');
  ctx.fillStyle = ch.flash > 0 && !S.reduced ? '#ffffff' : tunic;
  ctx.strokeStyle = '#231a14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(P[1].x + nx * shoulder, P[1].y + ny * shoulder);
  ctx.lineTo(P[2].x + nx * 11 * s + ux * sk, P[2].y + ny * 11 * s + uy * sk);
  ctx.lineTo(P[2].x - nx * 11 * s + ux * sk, P[2].y - ny * 11 * s + uy * sk);
  ctx.lineTo(P[1].x - nx * shoulder, P[1].y - ny * shoulder);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = ch.accent;
  ctx.lineWidth = 1.4 * s;
  ctx.beginPath();
  ctx.moveTo(P[2].x + nx * 9 * s, P[2].y + ny * 9 * s);
  ctx.lineTo(P[2].x - nx * 9 * s, P[2].y - ny * 9 * s);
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
  ctx.fillStyle = ch.flash > 0 && !S.reduced ? '#fff' : '#e8c9a0';
  ctx.strokeStyle = '#231a14';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(P[0].x, P[0].y, 10 * s, 0, 7);
  ctx.fill();
  ctx.stroke();
  if (ch.helmet > 0) helm(P[0].x, P[0].y, ha, s, ch.boss, ch.helmet < ch.helmetMax, f, ch.look);
  else {
    if (ch.look === 0 || ch.look === 7) {
      ctx.fillStyle = ch.look === 7 ? '#7e392b' : '#5e432e';
      ctx.beginPath();
      ctx.ellipse(P[0].x - f * 2 * s, P[0].y - 5 * s, 11 * s, 6 * s, ha, Math.PI, 7);
      ctx.fill();
      if (ch.look === 7) ctx.fillRect(P[0].x - f * 9 * s - 2 * s, P[0].y - 5 * s, 4 * s, 10 * s);
    }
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
    if (ch.kind === 'potter') {
      if (ch.draw > 0.03 && !ch.dead) {
        ctx.save();
        ctx.translate(P[4].x, P[4].y - 7);
        potShape();
        ctx.restore();
      }
      return;
    }
    ctx.strokeStyle = '#6b3f1f';
    ctx.lineWidth = 4 * s;
    ctx.beginPath();
    ctx.arc(cx, cy, R, th - 1.05, th + 1.05);
    ctx.stroke();
    if (ch.kind === 'crossbow') {
      ctx.lineWidth = 5 * s;
      ctx.beginPath();
      ctx.moveTo(P[4].x - Math.cos(th) * 14 * s, P[4].y - Math.sin(th) * 14 * s);
      ctx.lineTo(P[4].x + Math.cos(th) * 12 * s, P[4].y + Math.sin(th) * 12 * s);
      ctx.stroke();
    }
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
      const type = ch.ctrl === 'mouse' ? selectedProjectile(ch) : ch.ctrl === 'ai' ? ch.ai.type : 'normal';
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
function drawBag(kind, x, y, radius) {
  ctx.fillStyle = kind === 'pan' ? '#b07a3c' : kind === 'pocion' ? '#3d8fe0' : '#e8b628';
  ctx.strokeStyle = '#2a1a0a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#261414';
  ctx.font = 'bold 11px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText(kind === 'pan' ? 'P' : kind === 'pocion' ? 'E' : 'O', x, y + 4);
}
function drawField(p) {
  if (p.spent) return;
  const { x, y, w, h } = p;
  if (p.kind === 'wood') {
    ctx.fillStyle = '#532f21';
    ctx.fillRect(x - w / 2 - 2, y - h / 2, w + 4, h);
    ctx.fillStyle = '#ab7547';
    for (let i = -1; i <= 1; i++) ctx.fillRect(x + i * 9 - 3, y - h / 2 + 4, 6, h - 8);
    ctx.fillStyle = '#68554c';
    ctx.fillRect(x - w / 2 - 2, y - 15, w + 4, 5);
    ctx.fillRect(x - w / 2 - 2, y + 15, w + 4, 5);
    if (p.hp < FIELD.barricadeHp) {
      ctx.fillStyle = '#322017';
      ctx.fillRect(x - w / 2, y - h / 2 - 8, w, 4);
      ctx.fillStyle = '#f1bd86';
      ctx.fillRect(x - w / 2, y - h / 2 - 8, (w * p.hp) / FIELD.barricadeHp, 4);
    }
  } else if (p.kind === 'oil') {
    if (p.falling) {
      ctx.strokeStyle = '#c28b42';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x, y + 10);
      ctx.lineTo(x + 4, y + p.drop);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#694933';
      ctx.fillRect(x - 3, y + 8, 6, p.floor - y - 8);
    }
    ctx.fillStyle = '#38333b';
    ctx.strokeStyle = '#211c20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h / 2, p.falling ? 0.5 : 0, 0, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#bb8941';
    ctx.beginPath();
    ctx.ellipse(x + (p.falling ? 5 : 0), y - 7, w / 2 - 3, 5, p.falling ? 0.5 : 0, 0, 7);
    ctx.fill();
  } else {
    ctx.fillStyle = p.burn ? '#86472b' : '#c9a459';
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.fillStyle = '#856533';
    for (let i = -2; i <= 2; i++) ctx.fillRect(x - w / 2 + 3, y + i * 5, w - 6, 1);
    ctx.fillStyle = '#6d482b';
    ctx.fillRect(x - 10, y - h / 2, 3, h);
    ctx.fillRect(x + 7, y - h / 2, 3, h);
  }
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
    drawBag(r.bag, 0, 22, 8);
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
    helm(d.x, d.y - 10 * d.s, d.a, d.s, d.boss, true, d.face, d.look);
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
  ctx.font = '24px MedievalSharp, Georgia, serif';
  ctx.textAlign = right ? 'right' : 'left';
  ctx.fillText(ch.name, right ? x - 12 : x + 12, 40, w - 24);
  const bx = x0 + 12;
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(bx, 48, w - 24, 14);
  ctx.fillStyle = '#dfaa64';
  ctx.fillRect(bx, 48, ((w - 24) * ch.hpShown) / ch.maxHp, 14);
  ctx.fillStyle = '#c0392b';
  ctx.fillRect(bx, 48, ((w - 24) * ch.hp) / ch.maxHp, 14);
  ctx.fillStyle = '#2a1a10';
  ctx.fillRect(bx, 66, w - 24, 8);
  ctx.fillStyle = ch.tired ? '#7a8a9a' : '#6fbf4a';
  ctx.fillRect(bx, 66, ((w - 24) * ch.stam) / ch.maxStam, 8);
  ctx.font = '15px Alegreya, Georgia, serif';
  ctx.fillStyle = '#f6e7c6';
  const arm = [];
  if (ch.helmetMax) arm.push('Casco ' + '●'.repeat(ch.helmet) + '○'.repeat(ch.helmetMax - ch.helmet));
  if (ch.chestMax) arm.push('Peto ' + '●'.repeat(ch.chest) + '○'.repeat(ch.chestMax - ch.chest));
  if (isFinite(ch.shieldMax) && ch.shieldMax)
    arm.push('Escudo ' + '●'.repeat(ch.shieldHp) + '○'.repeat(ch.shieldMax - ch.shieldHp));
  const injury = Object.keys(HIT_ZONES).find((part) => ch.injuries[part] > 0);
  if (injury) {
    arm.unshift(HIT_ZONES[injury].text);
    ctx.fillStyle = '#ffce90';
  }
  ctx.fillText(arm.join('   ') || ' ', right ? x - 12 : x + 12, 85, w - 24);
}
function drawHUD() {
  const a = S.chars[0],
    b = S.chars.at(-1);
  if (!a) return;
  bars(a, 20, false);
  bars(b, W - 20, true);
  if (S.mode === 'coop') {
    ctx.save();
    ctx.translate(0, 80);
    bars(S.chars[1], 20, false);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(40,25,12,.55)';
  ctx.fillRect(W / 2 - 120, 14, 240, 74);
  ctx.strokeStyle = '#c9a970';
  ctx.strokeRect(W / 2 - 120, 14, 240, 74);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f6e7c6';
  ctx.font = '19px MedievalSharp, Georgia, serif';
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
  ctx.font = '19px Alegreya, Georgia, serif';
  ctx.fillText(
    S.mode === 'campaign'
      ? `Batalla ${S.wave} · Oro ${S.coins}`
      : S.mode === 'coop'
        ? `Oleada ${S.wave}`
        : S.training
          ? 'Entrenamiento'
          : `J1 ${S.score[0]} – ${S.score[1]} J2`,
    W / 2,
    78,
  );
  for (const ch of S.chars)
    if (ch.ctrl === 'p1' || ch.ctrl === 'p2' || (ch.ctrl === 'mouse' && ch.charge > 0)) {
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
  const type = selectedProjectile(pl);
  const sp = speedOf(pl.pending, type),
    a = pl.aim,
    h = pl.pts[4];
  let x = h.x + Math.cos(a) * 14,
    y = h.y + Math.sin(a) * 14,
    vx = Math.cos(a) * sp,
    vy = Math.sin(a) * sp;
  for (let i = 0; i < 26; i++) {
    vx += S.wind;
    vy += gravityOf(type);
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
  const light = LIGHT[S.mode === 'menu' ? 2 : (S.wave - 1) % LIGHT.length];
  const activeZoom = S.state === 'ending' && !S.reduced && S.defeated;
  const zoom = activeZoom ? S.zoom * 0.23 : 0;
  const focus = activeZoom ? S.defeated.pts[2] : null;
  const shake = S.reduced ? 0 : S.shake;
  const shakeX = Math.sin(S.t * 2.5 + shake) * shake;
  const shakeY = Math.cos(S.t * 2.1 + shake) * shake * 0.55;
  const drift = S.reduced ? 0 : Math.sin(S.t * 0.013) * 9 - (focus ? (focus.x - W / 2) * zoom : 0);
  drawBG(light, drift);
  ctx.save();
  ctx.translate(shakeX - (focus ? focus.x * zoom : 0), shakeY - (focus ? focus.y * zoom : 0));
  ctx.scale(1 + zoom, 1 + zoom);
  ctx.fillStyle = light.land[3];
  ctx.fillRect(-40, GROUND, W + 80, H - GROUND + 45);
  ctx.fillStyle = light.land[2];
  ctx.fillRect(-40, GROUND, W + 80, 6);
  const teams = [
    { color: '#2b4f9e', accent: '#f2c230' },
    { color: '#9b2a1f', accent: '#e8e0d0' },
  ];
  if (!S.towers.length) makeTowers(false);
  S.towers.forEach((t, i) => drawTower(t, i, S.chars.find((ch) => ch.tower === t) ?? teams[i], light === LIGHT[3]));
  for (const prop of S.field) drawField(prop);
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
  for (const ar of S.arrows) {
    if (ar.state !== 'fly') continue;
    trail(ar);
    arrowShape(ar.x, ar.y, ar.type === 'pot' ? ar.t * 0.19 : ar.ang, ar.type);
  }
  for (const r of S.ravens) drawRaven(r);
  for (const bag of S.bags) if (!bag.claimed) drawBag(bag.kind, bag.x, bag.y, bag.radius);
  for (const p of S.parts) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.c;
    if (p.chip) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.life * 0.18);
      ctx.fillRect(-p.r, -p.r * 0.4, p.r * 2, p.r * 0.8);
      ctx.restore();
      continue;
    }
    ctx.beginPath();
    if (p.feather) ctx.ellipse(p.x, p.y, p.r * 1.8, p.r * 0.6, p.life * 0.1, 0, 7);
    else ctx.arc(p.x, p.y, p.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawAimGuide();
  for (const t of S.texts) {
    ctx.globalAlpha = Math.min(1, t.life / 25);
    ctx.font = t.big ? 'bold 28px Alegreya, Georgia, serif' : 'bold 23px Alegreya, Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#1a100a';
    ctx.strokeText(t.txt, t.x, t.y);
    ctx.fillStyle = t.c;
    ctx.fillText(t.txt, t.x, t.y);
  }
  ctx.globalAlpha = 1;
  S.training?.draw();
  ctx.restore();
  if (S.state !== 'menu') drawHUD();
}

export { CLOUDS, render };
