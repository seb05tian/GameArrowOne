import { W, GROUND } from './config.js';
import { AI, CAMPAIGN, DIFFICULTIES, FIELD, FOES, PLAYER, ROUTE, SHOP_COSTS, STOCK, WIND } from './balance.js';
import { rand, clamp } from './utils.js';
import { audio, SFX } from './audio.js';
import { S, up, ammo, progress, settings } from './state.js';
import { saveProgress, starsFor } from './progress.js';
import { Char } from './ragdoll.js';
import { burst } from './effects.js';
import { updArrow, spawnRaven, updBags } from './combat.js';
import { makeField, updField } from './field.js';
import { updAI } from './ai.js';
import { updPlayerMouse, updPlayerKeys, clearInput } from './input.js';
import { showOv, hideOv, on, show, renderAmmo, menu, shop } from './ui.js';
import { CLOUDS } from './render.js';

const KEYS = {
  p1: { up: 'KeyW', down: 'KeyS', shield: 'KeyA', fire: 'ShiftLeft' },
  p2: { up: 'ArrowUp', down: 'ArrowDown', shield: 'ArrowRight', fire: 'ShiftRight' },
};
const BLUE = { color: '#2b4f9e', accent: '#f2c230' };
const RED = { color: '#9b2a1f', accent: '#e8e0d0' };
const GREEN = { color: '#316b58', accent: '#c4e5b2' };

function makeTowers(boss) {
  const coop = S.mode === 'coop';
  const ew = coop ? 242 : boss ? 204 : 170;
  const pw = coop ? 264 : S.mode === 'campaign' ? 192 : 150;
  const rise = { village: 30, forest: 8, fortress: -20, castle: -38 }[S.region] ?? 0;
  S.towers = [
    { x: 100, w: pw, y: Math.round(rand(540, 660) + rise) },
    { x: Math.round(rand(1160, W - ew - 46)), w: ew, y: Math.round(rand(470, 650) + rise) },
  ];
}
function resetWorld() {
  S.arrows = [];
  S.debris = [];
  S.parts = [];
  S.texts = [];
  S.ravens = [];
  S.bags = [];
  S.field = [];
  S.endT = 0;
  S.slowT = 0;
  S.hitStop = 0;
  S.shake = 0;
  S.zoom = 0;
  S.defeated = null;
  S.shots = S.hits = S.stars = 0;
  S.ravenT = rand(...FIELD.ravenStart);
  clearInput();
}
function startCampaign() {
  audio();
  S.mode = 'campaign';
  S.wave = progress.wave;
  S.coins = progress.coins;
  Object.assign(up, progress.up);
  Object.assign(ammo, STOCK, progress.stock);
  S.cur = 'normal';
  startBattle();
}
function checkpoint() {
  Object.assign(progress, {
    wave: S.wave + 1,
    coins: S.coins,
    up: { ...up },
    stock: { fire: ammo.fire, pierce: ammo.pierce, triple: ammo.triple },
  });
  saveProgress(progress);
}
function foeFor(w, difficulty, coop) {
  const i = (w - 1) % ROUTE.length;
  const cycle = Math.floor((w - 1) / ROUTE.length);
  const route = ROUTE[i];
  const foe = FOES[route.foe];
  return {
    ...foe,
    look: foe.look ?? route.foe,
    region: route.scene,
    hp: Math.round(foe.hp * (1 + cycle * CAMPAIGN.veteranHp) * (coop ? CAMPAIGN.coopHp : 1)),
    dmg: foe.dmg * (1 + cycle * CAMPAIGN.veteranDamage) * difficulty.damage,
    name: foe.name + (cycle ? ' (veterano)' : ''),
  };
}
function player(tower, face, options) {
  return new Char({
    tower,
    x: tower.x + tower.w / 2,
    y: tower.y,
    face,
    s: 1,
    maxHp: PLAYER.hp,
    maxStam: PLAYER.stam,
    helmet: SHOP_COSTS.helm[2],
    chest: 0,
    shieldHp: Infinity,
    dmgMult: PLAYER.dmg,
    ...options,
  });
}
function beginBattle(banner) {
  S.state = 'play';
  S.banner = banner;
  S.bannerT = 150;
  hideOv();
  renderAmmo();
  show('ammo', S.mode === 'campaign');
  show('shieldBtn', S.mode === 'campaign');
  show('dodgeBtns', S.mode === 'campaign');
  show('menuBtn', true);
}
function startBattle() {
  resetWorld();
  const coop = S.mode === 'coop';
  const difficulty = DIFFICULTIES[settings.difficulty];
  const foe = foeFor(S.wave, difficulty, coop);
  S.region = foe.region;
  makeTowers(foe.boss);
  const mw = Math.min(WIND.cap, WIND.initial + S.wave * WIND.wave);
  S.windBase = rand(-mw, mw);
  const [pt, et] = S.towers;
  const enemy = new Char({
    tower: et,
    x: et.x + et.w / 2,
    y: et.y,
    face: -1,
    s: foe.s,
    color: foe.color,
    accent: foe.accent,
    name: foe.name,
    maxHp: foe.hp,
    helmet: foe.helmet,
    chest: foe.chest,
    shieldHp: foe.shield,
    ctrl: 'ai',
    dmgMult: foe.dmg,
    boss: foe.boss,
    kind: foe.kind,
    look: foe.look,
  });
  enemy.ai.pace = difficulty.pace;
  enemy.ai.t *= difficulty.pace;
  if (coop) {
    S.chars = [
      player(pt, 1, { ...BLUE, x: pt.x + 54, name: 'Jugador 1', ctrl: 'p1' }),
      player(pt, 1, { ...GREEN, x: pt.x + 126, name: 'Jugador 2', ctrl: 'p2' }),
      enemy,
    ];
  } else {
    S.chars = [
      player(pt, 1, {
        ...BLUE,
        name: 'Tú',
        ctrl: 'mouse',
        maxHp: up.hp,
        maxStam: up.stam,
        helmet: up.helmet ? SHOP_COSTS.helm[2] : 0,
        chest: up.chest ? SHOP_COSTS.chest[2] : 0,
        dmgMult: up.dmg,
      }),
      enemy,
    ];
  }
  const w = S.wave - 1;
  S.aiErr = clamp(AI.aimError - w * AI.errorStep, AI.minError, AI.aimError) * difficulty.aim;
  S.windKnow = clamp(AI.windKnowledge + w * AI.windStep, 0, AI.maxWindKnowledge);
  S.shieldSkill = clamp(AI.shieldChance + w * AI.shieldStep, 0, AI.maxShieldChance);
  makeField();
  beginBattle(coop ? 'Oleada ' + S.wave + ' · ' + foe.name : 'Batalla ' + S.wave + ' · ' + foe.name);
}
function startCoop() {
  audio();
  S.mode = 'coop';
  S.wave = 1;
  startBattle();
}
function startDuel() {
  audio();
  S.mode = 'duel';
  S.wave = 1;
  S.region = null;
  S.score = [0, 0];
  duelRound();
}
function duelRound() {
  resetWorld();
  makeTowers(false);
  S.windBase = rand(-WIND.duel, WIND.duel);
  const [pt, et] = S.towers;
  S.chars = [
    player(pt, 1, { ...BLUE, name: 'Jugador 1', ctrl: 'p1' }),
    player(et, -1, { ...RED, name: 'Jugador 2', ctrl: 'p2' }),
  ];
  beginBattle('Ronda ' + (S.score[0] + S.score[1] + 1) + ' · al mejor de ' + (CAMPAIGN.duelWins * 2 - 1));
}
function onDeath(ch) {
  burst(ch.pts[2].x, ch.pts[2].y, '#d8c79a', 16, 6);
  if (S.state === 'play') {
    S.slowT = 0.85;
    if (S.mode === 'coop' && S.chars.some((ally) => ally.face === ch.face && !ally.dead)) return;
    S.defeated = ch;
    S.state = 'ending';
    S.endT = 0;
    clearInput();
    for (const c of S.chars) c.shield = false;
  }
}
function endRound() {
  const a = S.chars[0];
  const b = S.chars.at(-1);
  if (S.mode === 'campaign') {
    if (a.dead) {
      SFX.lose();
      S.state = 'over';
      showOv(
        '<div class="panel"><h2>Has caído en la batalla ' +
          S.wave +
          '</h2><button class="btn" id="bRetry">Reintentar batalla</button><button class="btn alt" id="bMenu">Menú</button></div>',
      );
      on('bRetry', startCampaign);
      on('bMenu', menu);
    } else {
      SFX.win();
      const rw = (CAMPAIGN.awardBase + S.wave * CAMPAIGN.awardWave) * (b.boss ? CAMPAIGN.bossAward : 1);
      S.coins += rw;
      S.stars = starsFor(a.hp, a.maxHp, S.hits, S.shots);
      progress.stars[S.wave] = Math.max(progress.stars[S.wave] || 0, S.stars);
      checkpoint();
      S.state = 'shop';
      shop(rw);
    }
  } else if (S.mode === 'coop') {
    if (S.chars.slice(0, -1).every((ch) => ch.dead)) {
      SFX.lose();
      S.state = 'over';
      showOv(
        '<div class="panel"><h2>El equipo cayó en la oleada ' +
          S.wave +
          '</h2><button class="btn" id="bAgain">Otra vez</button><button class="btn alt" id="bMenu">Menú</button></div>',
      );
      on('bAgain', startCoop);
      on('bMenu', menu);
    } else {
      SFX.win();
      S.wave++;
      startBattle();
    }
  } else {
    const wi = a.dead && b.dead ? -1 : a.dead ? 1 : 0;
    if (wi >= 0) S.score[wi]++;
    if (S.score.some((score) => score >= CAMPAIGN.duelWins)) {
      SFX.win();
      S.state = 'over';
      const n = S.score[0] >= CAMPAIGN.duelWins ? 1 : 2;
      showOv(
        '<div class="panel"><h2>¡Victoria del Jugador ' +
          n +
          '!</h2><p>Marcador final ' +
          S.score[0] +
          ' – ' +
          S.score[1] +
          '</p><button class="btn" id="bAgain">Otra vez</button><button class="btn alt" id="bMenu">Menú</button></div>',
      );
      on('bAgain', startDuel);
      on('bMenu', menu);
    } else duelRound();
  }
}

function step() {
  if (S.state === 'paused') return;
  S.t++;
  S.wind = S.windBase * (1 + WIND.gust * Math.sin(S.t * 0.01));
  if (S.bannerT > 0) S.bannerT--;
  if (S.state === 'play') {
    for (const ch of S.chars) {
      if (ch.ctrl === 'mouse') updPlayerMouse(ch);
      else if (ch.ctrl === 'ai') {
        const targets = S.chars.filter((target) => target.face !== ch.face && !target.dead);
        updAI(ch, targets[ch.ai.shots % targets.length]);
      } else updPlayerKeys(ch, KEYS[ch.ctrl]);
    }
    if (--S.ravenT <= 0) {
      spawnRaven();
      S.ravenT = rand(...FIELD.ravenInterval);
    }
    updField();
    updBags();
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

export { makeTowers, resetWorld, startCampaign, startDuel, startCoop, startBattle, checkpoint, onDeath, step };
