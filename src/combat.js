import { W, H, GROUND, G } from './config.js';
import { ARROW, FIELD, FIRE, HIT_ZONES, PHYSICS } from './balance.js';
import { rand } from './utils.js';
import { S } from './state.js';
import { SFX } from './audio.js';
import { BONES } from './skeleton.js';
import { floatText, burst, feathers, impact } from './effects.js';
import { hitField, ignite } from './field.js';
import { castCircle } from './geometry.js';
import { firstImpact } from './projectile-contact.js';
import { solidsFor } from './world-collision.js';
import { push, pushBone, refreshMass } from './verlet.js';

/* ---------- Disparo ---------- */
const speedOf = (p, type) =>
  type === 'bolt'
    ? ARROW.boltSpeed
    : type === 'pot'
      ? ARROW.potSpeed + p * ARROW.potPower
      : ARROW.speed + p * ARROW.power;
const gravityOf = (type) => (type === 'bolt' ? ARROW.boltGravity : type === 'pot' ? ARROW.potGravity : G);
function shoot(ch, power, type) {
  if (ch.dead || ch.stunned) return false;
  const sp = speedOf(power, type),
    h = ch.pts[4];
  const mk = (a) => {
    if (ch.ctrl === 'mouse') S.shots++;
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
  };
  const a = ch.aim;
  if (type === 'triple') {
    mk(a - ARROW.spread);
    mk(a);
    mk(a + ARROW.spread);
  } else mk(a);
  if (type === 'bolt') SFX.bolt();
  else if (type === 'pot') SFX.throwPot();
  else SFX.twang();
  push(h, -Math.cos(a), -Math.sin(a), 1.4 * power);
  ch.cool = ARROW.cool;
  return true;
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
    vx: Math.max(-18, Math.min(18, ar.vx * 0.25)) + rand(-1, 1),
    vy: -rand(4, 7),
    a: Math.atan2(p.y - ch.pts[2].y, p.x - ch.pts[2].x) + Math.PI / 2,
    va: rand(-0.3, 0.3),
    life: 420,
    s: ch.s,
    boss: ch.boss,
    look: ch.look,
    face: ch.face,
    color: ch.color,
    accent: ch.accent,
  });
  refreshMass(ch);
}
function arrowHitChar(ar, ch, h) {
  const kick = (f) => pushBone(ch, h, ar.x, ar.y, ar.vx, ar.vy, f);
  if (ch.dead) {
    stickArrow(ar, ch, h.bi);
    kick(0.6);
    SFX.thunk();
    return;
  }
  const sp = Math.min(PHYSICS.maxImpactSpeed, Math.hypot(ar.vx, ar.vy)),
    pierce = ar.type === 'pierce';
  let base = (ARROW.baseDamage + sp * ARROW.speedDamage) * ar.owner.dmgMult;
  if (ar.type === 'bolt') base *= ARROW.boltDamage;
  if (ar.owner.ctrl === 'mouse') S.hits++;
  if (h.part === 'shield') {
    SFX.wood();
    burst(ar.x, ar.y, '#c9a26b', 8, 5, true);
    kick(0.15);
    ch.stam = Math.max(0, ch.stam - ARROW.shieldDrain);
    if (isFinite(ch.shieldHp)) {
      ch.shieldHp -= pierce ? ARROW.pierceWear : 1;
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
    ch[key] = Math.max(0, ch[key] - (pierce ? ARROW.pierceWear : 1));
    SFX.clank();
    burst(ar.x, ar.y, '#ffe08a', 12, 6);
    if (ch[key] === 0) {
      armorDebris(ch, key, ar);
      impact(8, 0.05);
      floatText(ar.x, ar.y - 30, key === 'helmet' ? '¡Casco roto!' : '¡Peto roto!', '#ffd166', true);
    }
    if (!pierce) {
      const d = Math.max(1, Math.round(base * ARROW.armorChip));
      ch.damage(d);
      floatText(ar.x, ar.y - 12, '-' + d, '#ddd');
      kick(0.25);
      ch.muscle = Math.min(ch.muscle, 0.5);
      deflect(ar);
      return;
    }
    base *= ARROW.pierceDamage;
  }
  const zone = HIT_ZONES[h.part];
  const dmg = Math.round(base * zone.damage);
  stickArrow(ar, ch, h.bi);
  kick(zone.impulse);
  ch.muscle = Math.min(ch.muscle, h.part === 'torso' ? 0.38 : 0.55);
  SFX.thunk();
  if (ar.type === 'fire') {
    ch.burn = FIRE.duration;
    SFX.fire();
  }
  floatText(ar.x, ar.y - 14, '−' + dmg, h.part === 'head' ? '#ffd166' : '#fff', dmg >= 40);
  ch.damage(dmg);
  if (ch.dead) {
    kick(zone.impulse * 0.36);
    push(ch.pts[2], ar.vx, ar.vy - 9, 0.3);
  } else ch.injure(h.part, ar.x, ar.y);
}
function breakPot(ar) {
  ar.state = 'gone';
  burst(ar.x, ar.y, '#ee8c49', 24, 7, true);
  SFX.fire();
  impact(5, 0.045);
  for (const prop of S.field) {
    if (prop.kind === 'hay' && Math.hypot(prop.x - ar.x, prop.y - ar.y) <= ARROW.potRadius) ignite(prop, false);
  }
  for (const ch of S.chars) {
    const torso = ch.pts[2];
    const distance = Math.hypot(torso.x - ar.x, torso.y - ar.y);
    if (ch.dead || ch.face === ar.owner.face || distance > ARROW.potRadius) continue;
    const damage = Math.round(ARROW.potDamage * ar.owner.dmgMult * (1 - (distance / ARROW.potRadius) * 0.7));
    ch.burn = FIRE.duration;
    ch.damage(damage);
    floatText(torso.x, torso.y - 29, '−' + damage, '#ffad62', true);
  }
}
function updArrow(ar, solids) {
  if (ar.state === 'world') {
    if (ar.field?.spent || ++ar.t > 900) ar.state = 'gone';
    return;
  }
  if (ar.state !== 'fly') return;
  ar.t++;
  ar.vx += S.wind;
  ar.vy += gravityOf(ar.type);
  ar.ang = Math.atan2(ar.vy, ar.vx);
  const ray = { x: ar.x, y: ar.y, dx: ar.vx, dy: ar.vy };
  let hit = firstImpact(ray, S, solids ?? solidsFor(S.towers, S.field), ar.owner, ar.type);
  if (S.ravens.length) hit = interceptRavens(ray, hit, ar.owner);
  const distance = hit?.t ?? 1;
  ar.x += ray.dx * distance;
  ar.y += ray.dy * distance;

  if (hit) {
    if (S.training) S.training.contact = { x: ar.x, y: ar.y, t: S.t, part: hit.part, kind: hit.kind };
    if (hit.kind === 'field') hitField(hit.prop, ar);
    if (hit.kind === 'bag') collect(hit.bag, ar.owner);
    if (ar.type === 'pot') breakPot(ar);
    else if (hit.kind === 'body') arrowHitChar(ar, hit.ch, hit);
    else if (hit.kind === 'field' && hit.prop.kind === 'wood' && !hit.prop.spent) {
      ar.state = 'world';
      ar.field = hit.prop;
      ar.t = 0;
    } else if (hit.kind === 'stone' || hit.kind === 'ground') {
      ar.state = 'world';
      ar.t = 0;
      const stone = hit.kind === 'stone';
      burst(ar.x, ar.y, stone ? '#b5a392' : '#7a6a48', stone ? 8 : 5, stone ? 4 : 2, stone);
      if (stone) SFX.stone();
    } else ar.state = 'gone';
    return;
  }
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
function interceptRavens(ray, hit, owner) {
  const contacts = S.ravens
    .filter((r) => !r.dead)
    .map((r) => ({ raven: r, t: castCircle(ray, r.x, r.y, 19) }))
    .filter(({ t }) => t <= (hit?.t ?? 1))
    .sort((a, b) => a.t - b.t);
  for (const { raven, t } of contacts) {
    if (t > (hit?.t ?? 1)) break;
    const bag = hitRaven(raven);
    if (owner.dead) continue;
    const rest = {
      x: ray.x + t * ray.dx,
      y: ray.y + t * ray.dy,
      dx: (1 - t) * ray.dx,
      dy: (1 - t) * ray.dy,
    };
    const u = castCircle(rest, bag.x, bag.y, bag.radius + 5);
    if (u === Infinity) continue;
    const enter = t + (1 - t) * u;
    if (enter < (hit?.t ?? Infinity)) hit = { kind: 'bag', bag, t: enter };
  }
  return hit;
}
function hitRaven(r) {
  const bag = {
    x: r.x,
    y: r.y + 22,
    vx: r.vx * 0.76,
    vy: 0,
    kind: r.bag,
    radius: 10,
    life: FIELD.bagLife,
    rest: false,
    claimed: false,
  };
  S.bags.push(bag);
  r.dead = true;
  r.vx *= 0.3;
  r.vy = -2;
  SFX.caw();
  feathers(r.x, r.y);
  return bag;
}
function collect(bag, o) {
  bag.claimed = true;
  SFX.pickup();
  const { x, y } = bag;
  if (bag.kind === 'pan') {
    o.hp = Math.min(o.maxHp, o.hp + FIELD.bread);
    floatText(x, y, 'Pan: +' + FIELD.bread + ' vida', '#ffaf9c', true);
  } else if (bag.kind === 'pocion') {
    o.stam = o.maxStam;
    o.tired = false;
    floatText(x, y, 'Poción: estamina llena', '#8ad0ff', true);
  } else if (o.ctrl === 'mouse') {
    S.coins += FIELD.gold;
    floatText(x, y, '+' + FIELD.gold + ' de oro', '#f2c230', true);
  } else {
    o.hp = Math.min(o.maxHp, o.hp + FIELD.consolation);
    floatText(x, y, 'Oro: +' + FIELD.consolation + ' vida', '#f2c230', true);
  }
}
function updBags() {
  for (const bag of S.bags) {
    if (bag.claimed) continue;
    if (!bag.rest) {
      const prevY = bag.y;
      bag.vy += 0.35;
      bag.x = Math.max(12, Math.min(W - 12, bag.x + bag.vx));
      bag.y += bag.vy;
      const tower = S.towers.find(
        (t) => bag.x >= t.x && bag.x <= t.x + t.w && prevY + bag.radius <= t.y && bag.y + bag.radius >= t.y,
      );
      const surface = tower?.y ?? GROUND;
      if (bag.y + bag.radius >= surface) {
        bag.y = surface - bag.radius;
        bag.rest = true;
      }
    }
    if (!bag.rest) continue;
    bag.life--;
    const nearest = S.chars
      .filter((ch) => !ch.dead && Math.abs(ch.y - bag.y - bag.radius) <= 12 && Math.abs(ch.x - bag.x) <= FIELD.bagReach)
      .sort((a, b) => Math.abs(a.x - bag.x) - Math.abs(b.x - bag.x))[0];
    if (nearest) collect(bag, nearest);
  }
  S.bags = S.bags.filter((bag) => !bag.claimed && bag.life > 0);
}

export { speedOf, gravityOf, shoot, updArrow, spawnRaven, updBags };
