import { W, H, GROUND, G } from './config.js';
import { rand } from './utils.js';
import { S } from './state.js';
import { SFX } from './audio.js';
import { BONES } from './ragdoll.js';
import { floatText, burst, feathers, impact } from './effects.js';

/* ---------- Disparo ---------- */
const speedOf = (p) => 9 + p * 19;
function shoot(ch, power, type) {
  const sp = speedOf(power),
    h = ch.pts[4];
  const mk = (a) =>
    S.arrows.push({
      x: h.x + Math.cos(a) * 14,
      y: h.y + Math.sin(a) * 14,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      ang: a,
      owner: ch,
      type: type,
      state: 'fly',
      t: 0,
    });
  const a = ch.aim;
  if (type === 'triple') {
    mk(a - 0.065);
    mk(a);
    mk(a + 0.065);
  } else mk(a);
  SFX.twang();
  ch.cool = 20;
}
function stickArrow(ar, ch, bi) {
  const b = BONES[bi],
    a = ch.pts[b[0]],
    c = ch.pts[b[1]],
    th = Math.atan2(c.y - a.y, c.x - a.x);
  const tx = ar.x + Math.cos(ar.ang) * 6,
    ty = ar.y + Math.sin(ar.ang) * 6,
    dx = tx - a.x,
    dy = ty - a.y;
  ar.state = 'body';
  ar.ch = ch;
  ar.bi = bi;
  ar.lx = dx * Math.cos(-th) - dy * Math.sin(-th);
  ar.ly = dx * Math.sin(-th) + dy * Math.cos(-th);
  ar.rel = ar.ang - th;
  const mine = S.arrows.filter((x) => x.state === 'body' && x.ch === ch);
  if (mine.length > 14) mine[0].state = 'gone';
}
function deflect(ar) {
  S.debris.push({
    kind: 'arrow',
    type: ar.type,
    x: ar.x,
    y: ar.y,
    vx: -ar.vx * 0.22 + rand(-1, 1),
    vy: -Math.abs(ar.vy) * 0.25 - 3,
    a: ar.ang,
    va: rand(-0.4, 0.4),
    life: 220,
    s: 1,
  });
  ar.state = 'gone';
}
function armorDebris(ch, kind, ar) {
  const p = kind === 'helmet' ? ch.pts[0] : kind === 'chest' ? ch.pts[1] : ch.pts[4];
  S.debris.push({
    kind,
    x: p.x,
    y: p.y,
    vx: ar.vx * 0.25 + rand(-1, 1),
    vy: -rand(4, 7),
    a: 0,
    va: rand(-0.3, 0.3),
    life: 420,
    s: ch.s,
    boss: ch.boss,
    color: ch.color,
    accent: ch.accent,
  });
}
function arrowHitChar(ar, ch, h) {
  const kick = (f) => {
    const b = BONES[h.bi];
    for (const i of [b[0], b[1]]) {
      const p = ch.pts[i];
      p.px -= ar.vx * f;
      p.py -= ar.vy * f;
    }
  };
  if (ch.dead) {
    stickArrow(ar, ch, h.bi);
    kick(0.6);
    SFX.thunk();
    return;
  }
  const sp = Math.hypot(ar.vx, ar.vy),
    pierce = ar.type === 'pierce';
  let base = (14 + sp * 1.4) * (ar.owner.dmgMult || 1);
  if (h.part === 'shield') {
    SFX.wood();
    burst(ar.x, ar.y, '#c9a26b', 8);
    kick(0.15);
    ch.stam = Math.max(0, ch.stam - 6);
    if (isFinite(ch.shieldHp)) {
      ch.shieldHp -= pierce ? 2 : 1;
      if (ch.shieldHp <= 0) {
        ch.shieldHp = 0;
        ch.shield = false;
        armorDebris(ch, 'shield', ar);
        impact(8, 0.05);
        floatText(ch.pts[4].x, ch.pts[4].y - 30, '¡Escudo roto!', '#ffd166', true);
      }
    } else floatText(ar.x, ar.y - 10, '¡Bloqueado!', '#bfe3ff');
    deflect(ar);
    return;
  }
  const key = h.part === 'head' ? 'helmet' : h.part === 'torso' ? 'chest' : null;
  if (key && ch[key] > 0) {
    ch[key] = Math.max(0, ch[key] - (pierce ? 2 : 1));
    SFX.clank();
    burst(ar.x, ar.y, '#ffe08a', 12, 6);
    if (ch[key] === 0) {
      armorDebris(ch, key, ar);
      impact(8, 0.05);
      floatText(ar.x, ar.y - 30, key === 'helmet' ? '¡Casco roto!' : '¡Peto roto!', '#ffd166', true);
    }
    if (!pierce) {
      const d = Math.max(1, Math.round(base * 0.15));
      ch.damage(d);
      floatText(ar.x, ar.y - 12, '-' + d, '#ddd');
      kick(0.25);
      ch.muscle = Math.min(ch.muscle, 0.5);
      deflect(ar);
      return;
    }
    base *= 0.8;
  }
  const mult = h.part === 'head' ? 2.2 : h.part === 'torso' ? 1 : 0.6,
    dmg = Math.round(base * mult);
  stickArrow(ar, ch, h.bi);
  kick(0.45);
  ch.muscle = h.part === 'head' ? 0 : 0.2;
  SFX.thunk();
  if (ar.type === 'fire') {
    ch.burn = 180;
  }
  floatText(ar.x, ar.y - 14, '−' + dmg, h.part === 'head' ? '#ffd166' : '#fff', dmg >= 40);
  if (h.part === 'head') floatText(ch.pts[0].x, ch.pts[0].y - 46, '¡A la cabeza!', '#ffd166', true);
  ch.damage(dmg);
  if (ch.dead) {
    kick(1.1);
    for (const p of ch.pts) {
      p.px -= ar.vx * 0.25;
      p.py -= ar.vy * 0.15 + 3;
    }
  }
}
function updArrow(ar) {
  if (ar.state === 'world') {
    if (++ar.t > 900) ar.state = 'gone';
    return;
  }
  if (ar.state !== 'fly') return;
  ar.t++;
  ar.vx += S.wind;
  ar.vy += G;
  const n = Math.ceil(Math.hypot(ar.vx, ar.vy) / 5);
  for (let i = 0; i < n; i++) {
    ar.x += ar.vx / n;
    ar.y += ar.vy / n;
    for (const r of S.ravens) if (!r.dead && Math.hypot(ar.x - r.x, ar.y - r.y) < 24) hitRaven(r, ar);
    for (const ch of S.chars) {
      if (ch === ar.owner) continue;
      const h = ch.hitTest(ar.x, ar.y);
      if (h) {
        arrowHitChar(ar, ch, h);
        return;
      }
    }
    for (const t of S.towers)
      if (ar.x > t.x && ar.x < t.x + t.w && ar.y > t.y) {
        ar.state = 'world';
        ar.t = 0;
        ar.ang = Math.atan2(ar.vy, ar.vx);
        burst(ar.x, ar.y, '#b5a392', 8, 4, true);
        SFX.wood();
        return;
      }
    if (ar.y > GROUND) {
      ar.y = GROUND + 3;
      ar.state = 'world';
      ar.t = 0;
      ar.ang = Math.atan2(ar.vy, ar.vx);
      burst(ar.x, GROUND, '#7a6a48', 5, 2);
      return;
    }
  }
  ar.ang = Math.atan2(ar.vy, ar.vx);
  if (ar.type === 'fire' && S.t % 2 === 0)
    S.parts.push({
      x: ar.x,
      y: ar.y,
      vx: rand(-0.4, 0.4),
      vy: rand(-0.8, 0),
      life: 20,
      max: 20,
      c: '#ff8a2a',
      r: rand(2, 4),
      g: -0.02,
    });
  if (ar.x < -300 || ar.x > W + 300 || ar.y > H + 60) ar.state = 'gone';
}

/* ---------- Cuervos con provisiones ---------- */
function spawnRaven() {
  const d = Math.random() < 0.5 ? 1 : -1,
    r = Math.random();
  S.ravens.push({
    x: d === 1 ? -40 : W + 40,
    y: rand(80, 240),
    vx: d * rand(2, 3.1),
    vy: 0,
    t: 0,
    dead: false,
    a: 0,
    bag: r < 0.45 ? 'pan' : r < 0.75 ? 'pocion' : 'oro',
  });
}
function hitRaven(r, ar) {
  r.dead = true;
  r.vx *= 0.3;
  r.vy = -2;
  SFX.caw();
  feathers(r.x, r.y);
  const o = ar.owner;
  if (o.dead) return;
  SFX.pickup();
  if (r.bag === 'pan') {
    o.hp = Math.min(o.maxHp, o.hp + 35);
    floatText(r.x, r.y, 'Pan: +35 vida', '#ff9b9b', true);
  } else if (r.bag === 'pocion') {
    o.stam = o.maxStam;
    o.tired = false;
    floatText(r.x, r.y, 'Poción: estamina llena', '#8ad0ff', true);
  } else if (o.ctrl === 'mouse') {
    S.coins += 25;
    floatText(r.x, r.y, '+25 de oro', '#f2c230', true);
  } else {
    o.hp = Math.min(o.maxHp, o.hp + 20);
    floatText(r.x, r.y, 'Oro: +20 vida', '#f2c230', true);
  }
}

export { speedOf, shoot, updArrow, spawnRaven };
