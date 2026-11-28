import { G, GROUND } from './config.js';
import { rand, clamp } from './utils.js';
import { S } from './state.js';
import { speedOf, shoot } from './combat.js';

/* ---------- IA ---------- */
function simMiss(x, y, ang, sp, wind, tx, ty) {
  let vx = Math.cos(ang) * sp,
    vy = Math.sin(ang) * sp;
  for (let i = 0; i < 300; i++) {
    vx += wind;
    vy += G;
    const nx = x + vx,
      ny = y + vy;
    if ((x - tx) * (nx - tx) <= 0) {
      const t = (tx - x) / (nx - x || 1e-6);
      return Math.abs(y + (ny - y) * t - ty);
    }
    x = nx;
    y = ny;
    if (y > GROUND + 40) return 1e6;
  }
  return 1e9;
}
function plan(ch, foe) {
  const tx = foe.pts[2].x,
    ty = (foe.pts[1].y + foe.pts[2].y) / 2,
    wind = S.wind * S.windKnow,
    n = ch.pts[1];
  let best = null;
  for (const p of [0.62, 0.78, 0.92]) {
    const sp = speedOf(p);
    for (let la = -1.35; la <= 0.4; la += 0.02) {
      const ang = ch.face === 1 ? la : Math.PI - la;
      const ox = n.x + Math.cos(ang) * 45 * ch.s,
        oy = n.y + 4 * ch.s + Math.sin(ang) * 45 * ch.s;
      const m = simMiss(ox, oy, ang, sp, wind, tx, ty);
      if (!best || m < best.m) best = { m, la, p };
    }
  }
  const A = ch.ai;
  A.target = best.la + (Math.random() * 2 - 1) * S.aiErr;
  A.power = clamp(best.p + (Math.random() * 2 - 1) * 0.015, 0, 1);
  A.type = ch.boss && Math.random() < 0.35 ? 'triple' : S.wave >= 3 && Math.random() < 0.15 ? 'fire' : 'normal';
}
function updAI(ch, foe) {
  const A = ch.ai;
  if (ch.dead || foe.dead) {
    ch.draw *= 0.9;
    ch.shield = false;
    return;
  }
  if (ch.shieldHp > 0) {
    if (A.shieldT > 0) {
      A.shieldT--;
      ch.shield = A.shieldT > 0 && !ch.tired;
      if (ch.shield) return;
    } else
      for (const ar of S.arrows) {
        if (
          ar.state === 'fly' &&
          ar.owner !== ch &&
          !ar.seen &&
          Math.sign(ar.vx) === -ch.face &&
          Math.abs(ar.x - ch.x) < 420
        ) {
          ar.seen = true;
          if (!ch.tired && Math.random() < S.shieldSkill) {
            A.shieldT = 55;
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
      A.drawTime = ch.boss ? 60 : rand(40, 60);
    }
  } else {
    A.dt++;
    ch.aimL += (A.target - ch.aimL) * 0.09;
    ch.draw = Math.min(1, A.dt / A.drawTime);
    if (A.dt >= A.drawTime) {
      ch.aimL = A.target;
      shoot(ch, A.power, A.type);
      ch.draw = 0;
      A.phase = 'wait';
      A.t = Math.max(45, rand(85, 150) - S.wave * 4);
    }
  }
}

export { updAI };
