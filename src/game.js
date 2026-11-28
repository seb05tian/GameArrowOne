import { W, GROUND, FOES } from './config.js';
import { rand, clamp } from './utils.js';
import { audio, SFX } from './audio.js';
import { S, up, ammo } from './state.js';
import { Char } from './ragdoll.js';
import { burst } from './effects.js';
import { updArrow, spawnRaven } from './combat.js';
import { updAI } from './ai.js';
import { updPlayerMouse, updPlayerKeys } from './input.js';
import { showOv, hideOv, on, show, renderAmmo, menu, shop } from './ui.js';
import { CLOUDS } from './render.js';

/* ---------- Flujo de partida ---------- */
function makeTowers(boss) {
  const ew = boss ? 180 : 150,
    ex = Math.round(rand(1180, 1560 - ew - 40));
  S.towers = [
    { x: 100, w: 150, y: Math.round(rand(540, 660)) },
    { x: ex, w: ew, y: Math.round(rand(470, 650)) },
  ];
}
function resetWorld() {
  S.arrows = [];
  S.debris = [];
  S.parts = [];
  S.texts = [];
  S.ravens = [];
  S.endT = 0;
  S.slowT = 0;
  S.hitStop = 0;
  S.shake = 0;
  S.zoom = 0;
  S.defeated = null;
  S.ravenT = rand(240, 420);
}
function startCampaign() {
  audio();
  S.mode = 'campaign';
  S.wave = 1;
  S.coins = 0;
  Object.assign(up, { hp: 100, dmg: 1, stam: 100, helmet: 0, chest: 0, lvHp: 0, lvDmg: 0, lvStam: 0 });
  Object.assign(ammo, { normal: Infinity, fire: 3, pierce: 2, triple: 2 });
  S.cur = 'normal';
  startBattle();
}
function foeFor(w) {
  const cyc = Math.floor((w - 1) / 5),
    b = FOES[(w - 1) % 5];
  return Object.assign({}, b, {
    hp: Math.round(b.hp * (1 + cyc * 0.3)),
    dmg: b.dmg * (1 + cyc * 0.15),
    name: b.name + (cyc ? ' (veterano)' : ''),
  });
}
function startBattle() {
  resetWorld();
  const F = foeFor(S.wave);
  makeTowers(F.boss);
  const mw = Math.min(0.055, 0.012 + S.wave * 0.007);
  S.windBase = (Math.random() * 2 - 1) * mw;
  const pt = S.towers[0],
    et = S.towers[1];
  const pl = new Char({
    x: pt.x + pt.w / 2,
    y: pt.y,
    face: 1,
    s: 1,
    color: '#2b4f9e',
    accent: '#f2c230',
    name: 'Tú',
    maxHp: up.hp,
    maxStam: up.stam,
    helmet: up.helmet ? 2 : 0,
    chest: up.chest ? 3 : 0,
    shieldHp: Infinity,
    ctrl: 'mouse',
    dmgMult: up.dmg,
  });
  const en = new Char({
    x: et.x + et.w / 2,
    y: et.y,
    face: -1,
    s: F.s,
    color: F.color,
    accent: F.accent,
    name: F.name,
    maxHp: F.hp,
    helmet: F.helmet,
    chest: F.chest,
    shieldHp: F.shield,
    ctrl: 'ai',
    dmgMult: F.dmg,
    boss: F.boss,
    look: (S.wave - 1) % FOES.length,
  });
  S.chars = [pl, en];
  const w = S.wave - 1;
  S.aiErr = clamp(0.1 - w * 0.01, 0.025, 0.1);
  S.windKnow = clamp(0.15 + w * 0.12, 0, 0.95);
  S.shieldSkill = clamp(0.35 + w * 0.06, 0, 0.85);
  S.state = 'play';
  S.banner = 'Batalla ' + S.wave + ': ' + F.name;
  S.bannerT = 150;
  hideOv();
  renderAmmo();
  show('ammo', true);
  show('shieldBtn', true);
  show('menuBtn', true);
}
function startDuel() {
  audio();
  S.mode = 'duel';
  S.score = [0, 0];
  duelRound();
}
function duelRound() {
  resetWorld();
  makeTowers(false);
  S.windBase = (Math.random() * 2 - 1) * 0.045;
  S.aiErr = 0;
  const pt = S.towers[0],
    et = S.towers[1];
  const base = { s: 1, maxHp: 100, helmet: 2, chest: 0, shieldHp: Infinity, dmgMult: 1 };
  S.chars = [
    new Char(
      Object.assign({}, base, {
        x: pt.x + pt.w / 2,
        y: pt.y,
        face: 1,
        color: '#2b4f9e',
        accent: '#f2c230',
        name: 'Jugador 1',
        ctrl: 'p1',
      }),
    ),
    new Char(
      Object.assign({}, base, {
        x: et.x + et.w / 2,
        y: et.y,
        face: -1,
        color: '#9b2a1f',
        accent: '#e8e0d0',
        name: 'Jugador 2',
        ctrl: 'p2',
      }),
    ),
  ];
  S.state = 'play';
  S.banner = 'Ronda ' + (S.score[0] + S.score[1] + 1) + ' · al mejor de 5';
  S.bannerT = 130;
  hideOv();
  show('ammo', false);
  show('shieldBtn', false);
  show('menuBtn', true);
}
function onDeath(ch) {
  burst(ch.pts[2].x, ch.pts[2].y, '#d8c79a', 16, 6);
  if (S.state === 'play') {
    S.slowT = 0.85;
    S.defeated = ch;
    S.state = 'ending';
    S.endT = 0;
  }
}
function endRound() {
  const [a, b] = S.chars;
  if (S.mode === 'campaign') {
    if (a.dead) {
      SFX.lose();
      S.state = 'over';
      showOv(
        `<div class="panel"><h2>Has caído en la batalla ${S.wave}</h2><p>Tu oro acumulado: <span class="gold">${S.coins}</span></p><button class="btn" id="bRetry">Volver a empezar</button><button class="btn alt" id="bMenu">Menú</button></div>`,
      );
      on('bRetry', startCampaign);
      on('bMenu', menu);
    } else {
      SFX.win();
      const rw = Math.round((30 + S.wave * 8) * (b.boss ? 3 : 1));
      S.coins += rw;
      S.state = 'shop';
      shop(rw);
    }
  } else {
    const wi = a.dead && b.dead ? -1 : a.dead ? 1 : 0;
    if (wi >= 0) S.score[wi]++;
    if (S.score[0] >= 3 || S.score[1] >= 3) {
      SFX.win();
      S.state = 'over';
      const n = S.score[0] >= 3 ? 1 : 2;
      showOv(
        `<div class="panel"><h2>¡Victoria del Jugador ${n}!</h2><p>Marcador final ${S.score[0]} – ${S.score[1]}</p><button class="btn" id="bAgain">Otra vez</button><button class="btn alt" id="bMenu">Menú</button></div>`,
      );
      on('bAgain', startDuel);
      on('bMenu', menu);
    } else duelRound();
  }
}

/* ---------- Simulación ---------- */
function step() {
  if (S.state === 'paused') return;
  S.t++;
  S.wind = S.windBase * (1 + 0.15 * Math.sin(S.t * 0.01));
  if (S.bannerT > 0) S.bannerT--;
  const [a, b] = S.chars;
  if (S.state === 'play') {
    if (a && b) {
      if (a.ctrl === 'mouse') updPlayerMouse(a);
      else if (a.ctrl === 'p1') updPlayerKeys(a, { up: 'KeyW', down: 'KeyS', shield: 'KeyA', fire: 'ShiftLeft' });
      if (b.ctrl === 'ai') updAI(b, a);
      else if (b.ctrl === 'p2')
        updPlayerKeys(b, { up: 'ArrowUp', down: 'ArrowDown', shield: 'ArrowRight', fire: 'ShiftRight' });
    }
    if (--S.ravenT <= 0) {
      spawnRaven();
      S.ravenT = rand(420, 720);
    }
  }
  for (const c of S.chars) c.step();
  for (const ar of S.arrows) updArrow(ar);
  S.arrows = S.arrows.filter((x) => x.state !== 'gone');
  for (const r of S.ravens) {
    r.t++;
    if (!r.dead) {
      r.x += r.vx;
      r.y += Math.sin(r.t * 0.05) * 0.6;
    } else {
      r.vy += 0.4;
      r.x += r.vx;
      r.y += r.vy;
      r.a += 0.15;
    }
  }
  S.ravens = S.ravens.filter((r) => r.x > -80 && r.x < W + 80 && r.y < GROUND);
  for (const d of S.debris) {
    d.life--;
    const py = d.y;
    d.vy += 0.4;
    d.x += d.vx;
    d.y += d.vy;
    d.a += d.va;
    let gy = GROUND;
    for (const t of S.towers)
      if (d.x > t.x && d.x < t.x + t.w && d.y > t.y) {
        if (py <= t.y + 1) gy = t.y;
        else {
          d.x = d.vx > 0 ? t.x - 1 : t.x + t.w + 1;
          d.vx *= -0.4;
        }
      }
    if (d.y > gy) {
      d.y = gy;
      d.vy *= -0.35;
      d.vx *= 0.7;
      d.va *= 0.6;
      if (Math.abs(d.vy) < 1) d.vy = 0;
    }
  }
  S.debris = S.debris.filter((d) => d.life > 0);
  for (const p of S.parts) {
    p.vx *= p.feather ? 0.96 : 1;
    p.vy += p.g;
    p.x += p.vx;
    p.y += p.vy;
    p.life--;
  }
  S.parts = S.parts.filter((p) => p.life > 0);
  if (S.parts.length > 240) S.parts.splice(0, S.parts.length - 240);
  for (const t of S.texts) {
    t.y -= 0.7;
    t.life--;
  }
  S.texts = S.texts.filter((t) => t.life > 0);
  for (const c of CLOUDS) {
    c.x += 0.15 + S.wind * 30;
    if (c.x > W + 200) c.x = -200;
    if (c.x < -200) c.x = W + 200;
  }
  if (S.state === 'ending' && ++S.endT > 110) endRound();
}

export { makeTowers, resetWorld, startCampaign, startDuel, startBattle, onDeath, step };
