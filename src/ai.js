import { GROUND } from './config.js';
import { AI, FIELD } from './balance.js';
import { rand, clamp } from './utils.js';
import { S } from './state.js';
import { speedOf, gravityOf, shoot } from './combat.js';
import { floatText } from './effects.js';

function simMiss(x, y, ang, sp, wind, gravity, tx, ty) {
  let vx = Math.cos(ang) * sp,
    vy = Math.sin(ang) * sp;
  for (let i = 0; i < 300; i++) {
    vx += wind;
    vy += gravity;
    const nx = x + vx,
      ny = y + vy;
    if ((x - tx) * (nx - tx) <= 0) {
      const t = (tx - x) / (nx - x || 1e-6);
      return Math.abs(y + (ny - y) * t - ty);
    }
    x = nx;
    y = ny;
    if (y > GROUND + 40) return Infinity;
  }
  return Infinity;
}
function plan(ch, foe) {
  const A = ch.ai;
  A.type =
    ch.kind === 'crossbow'
      ? 'bolt'
      : ch.kind === 'potter'
        ? 'pot'
        : A.enraged || (ch.boss && Math.random() < AI.bossTriple)
          ? 'triple'
          : S.wave >= AI.fireWave && Math.random() < AI.fireChance
            ? 'fire'
            : 'normal';
  const bag =
    Math.random() < AI.bagChance && S.bags.find((b) => b.rest && !b.claimed && (b.x - ch.x) * ch.face > FIELD.bagReach);
  const tx = bag ? bag.x : foe.pts[2].x;
  const ty = bag ? bag.y : (foe.pts[1].y + foe.pts[2].y) / 2;
  const wind = S.wind * S.windKnow;
  const gravity = gravityOf(A.type);
  const n = ch.pts[1];
  const powers = A.type === 'bolt' ? [1] : A.type === 'pot' ? [0.85, 0.93, 1] : [0.62, 0.78, 0.92, 1];
  let best = { m: Infinity, la: -0.72, p: 1 };
  for (const p of powers) {
    const sp = speedOf(p, A.type);
    for (let la = -1.35; la <= (A.type === 'pot' ? -0.74 : 0.4); la += 0.02) {
      const ang = ch.face === 1 ? la : Math.PI - la;
      const ox = n.x + Math.cos(ang) * 45 * ch.s;
      const oy = n.y + 4 * ch.s + Math.sin(ang) * 45 * ch.s;
      const m = simMiss(ox, oy, ang, sp, wind, gravity, tx, ty);
      if (m < best.m) best = { m, la, p };
    }
  }
  A.target = clamp(best.la + rand(-S.aiErr, S.aiErr), -1.45, 0.6);
  A.power = clamp(best.p + rand(-0.015, 0.015), 0, 1);
}
function updAI(ch, foe) {
  const A = ch.ai;
  if (ch.dead || !foe) {
    ch.draw *= 0.9;
    ch.shield = false;
    return;
  }
  if (ch.stunned) {
    ch.draw = 0;
    ch.shield = false;
    A.shieldT = 0;
    return;
  }
  if (ch.boss && !A.enraged && ch.hp < ch.maxHp * AI.bossThreshold) {
    A.enraged = true;
    S.banner = 'El Caballero Negro desata sus andanadas';
    S.bannerT = 130;
    floatText(ch.x, ch.y - 156 * ch.s, '¡Furia!', '#ffab70', true);
    A.phase = 'wait';
    A.t = 24;
  }
  if (ch.shieldHp > 0) {
    if (A.shieldT > 0) {
      A.shieldT--;
      ch.shield = A.shieldT > 0 && !ch.tired;
      if (ch.shield) return;
    } else {
      const chance = ch.kind === 'guard' ? Math.max(AI.guardChance, S.shieldSkill) : S.shieldSkill;
      for (const ar of S.arrows) {
        if (
          ar.state !== 'fly' ||
          ar.owner.face === ch.face ||
          ar.seen ||
          Math.sign(ar.vx) !== -ch.face ||
          Math.abs(ar.x - ch.x) >= 420
        )
          continue;
        ar.seen = true;
        if (!ch.tired && Math.random() < chance) {
          A.shieldT = AI.shieldTicks;
          ch.shield = true;
          ch.draw = 0;
          A.phase = 'wait';
          A.t = Math.max(A.t, 30);
          return;
        }
      }
    }
  }
  if (A.phase === 'wait') {
    ch.draw *= 0.85;
    if (--A.t <= 0) {
      plan(ch, foe);
      A.phase = 'draw';
      A.dt = 0;
      A.drawTime =
        ch.kind === 'crossbow'
          ? AI.crossbowDraw
          : ch.kind === 'potter'
            ? AI.potDraw
            : A.enraged
              ? AI.bossFinalDraw
              : ch.boss
                ? AI.bossDraw
                : rand(...AI.draw);
    }
  } else {
    A.dt += ch.chargeRate;
    ch.aimL += (A.target - ch.aimL) * 0.09;
    ch.draw = Math.min(1, A.dt / A.drawTime);
    if (A.dt >= A.drawTime) {
      ch.aimL = A.target;
      shoot(ch, A.power, A.type);
      ch.draw = 0;
      A.phase = 'wait';
      A.shots++;
      const pace = A.pace;
      if (ch.kind === 'crossbow') A.t = rand(...AI.crossbowWait) * pace;
      else if (A.enraged) A.t = rand(...AI.bossFinalWait) * pace;
      else A.t = Math.max(AI.fastestWait, rand(...AI.wait) - S.wave * AI.waveHaste) * pace;
    }
  }
}

export { updAI };
