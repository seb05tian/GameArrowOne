import { GROUND } from './config.js';
import { AI, FIRE, PLAYER, STAMINA } from './balance.js';
import { rand, segDist } from './utils.js';
import { S } from './state.js';
import { floatText, impact } from './effects.js';
import { onDeath } from './game.js';

/* ---------- Muñeco de trapo ---------- */
// 0 cabeza 1 cuello 2 pelvis 3 codoF 4 manoF 5 codoB 6 manoB 7 rodillaA 8 pieA 9 rodillaB 10 pieB
const BONES = [
  [1, 0, 'head'],
  [1, 2, 'torso'],
  [1, 3, 'arm'],
  [3, 4, 'arm'],
  [1, 5, 'arm'],
  [5, 6, 'arm'],
  [2, 7, 'leg'],
  [7, 8, 'leg'],
  [2, 9, 'leg'],
  [9, 10, 'leg'],
];
class Char {
  constructor(o) {
    Object.assign(this, o);
    this.maxStam = this.maxStam || PLAYER.stam;
    this.hp = this.maxHp;
    this.hpShown = this.hp;
    this.stam = this.maxStam;
    this.aimL = -0.3;
    this.draw = 0;
    this.charge = 0;
    this.pending = 0;
    this.shield = false;
    this.tired = false;
    this.muscle = 1;
    this.dead = false;
    this.burn = 0;
    this.flash = 0;
    this.cool = 0;
    this.dodgeT = 0;
    this.dodgeCool = 0;
    this.dodgeDx = 0;
    this.helmetMax = this.helmet;
    this.chestMax = this.chest;
    this.shieldMax = this.shieldHp;
    const s = this.s;
    this.len = [13 * s, 34 * s, 16 * s, 16 * s, 16 * s, 16 * s, 22 * s, 22 * s, 22 * s, 22 * s];
    this.pts = this.targets().map((p) => ({ x: p.x, y: p.y, px: p.x, py: p.y }));
    this.ai = {
      t: rand(...AI.initialWait),
      shots: 0,
      enraged: false,
      phase: 'wait',
      target: -0.4,
      power: 0.8,
      shieldT: 0,
      dt: 0,
      drawTime: 50,
      type: 'normal',
    };
  }
  get aim() {
    return this.face === 1 ? this.aimL : Math.PI - this.aimL;
  }
  targets() {
    const s = this.s,
      f = this.face,
      X = this.x,
      Y = this.y;
    const P = (lx, ly) => ({ x: X + lx * f * s, y: Y + ly * s });
    const ca = Math.cos(this.aimL),
      sa = Math.sin(this.aimL),
      sh = -74;
    let elF, haF, elB, haB;
    if (this.shield) {
      elF = P(11, -66);
      haF = P(22, -72);
      elB = P(-6, -62);
      haB = P(4, -52);
    } else {
      elF = P(-1 + ca * 16, sh + sa * 16);
      haF = P(-1 + ca * 31, sh + sa * 31);
      const d = 31 - this.draw * 24;
      haB = P(-1 + ca * d, sh + sa * d);
      elB = P(-1 + ca * d * 0.5 - 8, sh + sa * d * 0.5 - 6);
    }
    return [P(1, -91), P(-1, -78), P(0, -44), elF, haF, elB, haB, P(-7, -22), P(-11, 0), P(8, -22), P(12, 0)];
  }
  step() {
    if (this.dodgeCool > 0) this.dodgeCool--;
    if (!this.dead && this.dodgeT > 0) {
      this.x += this.dodgeDx;
      this.dodgeT--;
    }
    const damp = this.dead ? 0.995 : 0.92;
    for (const p of this.pts) {
      const vx = (p.x - p.px) * damp,
        vy = (p.y - p.py) * damp;
      p.px = p.x;
      p.py = p.y;
      p.x += vx;
      p.y += vy + 0.45;
    }
    if (!this.dead) {
      this.muscle = Math.min(1, this.muscle + 0.022);
      const T = this.targets(),
        m = this.muscle;
      for (let i = 0; i < 11; i++) {
        const foot = i === 8 || i === 10;
        const k = foot ? 0.6 * Math.max(m, 0.55) : (i >= 3 && i <= 6 ? 0.35 : 0.22) * m;
        const p = this.pts[i];
        p.x += (T[i].x - p.x) * k;
        p.y += (T[i].y - p.y) * k;
      }
    }
    for (let it = 0; it < 5; it++)
      BONES.forEach((b, bi) => {
        const a = this.pts[b[0]],
          c = this.pts[b[1]];
        const dx = c.x - a.x,
          dy = c.y - a.y,
          d = Math.hypot(dx, dy) || 0.001,
          df = ((d - this.len[bi]) / d) * 0.5;
        a.x += dx * df;
        a.y += dy * df;
        c.x -= dx * df;
        c.y -= dy * df;
      });
    for (const p of this.pts) collidePoint(p);
    if (this.flash > 0) this.flash--;
    this.hpShown += (this.hp - this.hpShown) * 0.1;
    if (this.cool > 0) this.cool--;
    if (this.burn > 0) {
      this.burn--;
      if (this.burn % FIRE.tick === 0 && !this.dead) {
        this.damage(FIRE.damage);
        floatText(this.pts[2].x, this.pts[2].y - 30, '−' + FIRE.damage, '#ff9a3c');
      }
      if (S.t % 2 === 0) {
        const p = this.pts[(Math.random() * 3) | 0];
        S.parts.push({
          x: p.x + rand(-6, 6),
          y: p.y,
          vx: rand(-0.5, 0.5),
          vy: rand(-2.5, -1),
          life: 30,
          max: 30,
          c: Math.random() < 0.5 ? '#ffb03a' : '#ff5a1f',
          r: rand(3, 6),
          g: -0.02,
        });
      }
    }
    if (!this.dead) {
      if (this.shield) {
        this.stam -= STAMINA.shield;
        if (this.stam <= 0) {
          this.stam = 0;
          this.shield = false;
          this.tired = true;
          floatText(this.pts[0].x, this.pts[0].y - 30, '¡Agotado!', '#8ad0ff');
        }
      } else this.stam = Math.min(this.maxStam, this.stam + STAMINA.recover);
      if (this.tired && this.stam > STAMINA.ready) this.tired = false;
    }
  }
  hitTest(x, y) {
    const s = this.s,
      P = this.pts;
    if (this.shield && this.shieldHp > 0) {
      const h = P[4];
      if (Math.hypot(x - h.x, y - (h.y + 4 * s)) < 19 * s) return { part: 'shield', bi: 3 };
    }
    if (Math.hypot(x - P[0].x, y - P[0].y) < 11 * s) return { part: 'head', bi: 0 };
    for (let bi = 1; bi < BONES.length; bi++) {
      const b = BONES[bi],
        r = (bi === 1 ? 10 : 5.5) * s;
      if (segDist(x, y, P[b[0]], P[b[1]]) < r) return { part: b[2], bi };
    }
    return null;
  }
  damage(n) {
    if (this.dead) return;
    this.hp -= n;
    this.flash = S.reduced ? 0 : 6;
    if (n >= 10) impact(n >= 40 ? 7 : 3, n >= 40 ? 0.055 : 0);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.shield = false;
      this.muscle = 0;
      this.draw = 0;
      onDeath(this);
    }
  }
}
function collidePoint(p) {
  if (p.y > GROUND) {
    const vy = p.y - p.py;
    p.y = GROUND;
    p.py = p.y + vy * 0.25;
    const vx = p.x - p.px;
    p.px = p.x - vx * 0.7;
  }
  for (const t of S.towers) {
    if (p.x > t.x && p.x < t.x + t.w && p.y > t.y) {
      const dl = p.x - t.x,
        dr = t.x + t.w - p.x,
        dt = p.y - t.y;
      if (dt < dl && dt < dr) {
        const vy = p.y - p.py;
        p.y = t.y;
        p.py = p.y + vy * 0.25;
        const vx = p.x - p.px;
        p.px = p.x - vx * 0.7;
      } else if (dl < dr) {
        p.x = t.x;
        p.px = p.x;
      } else {
        p.x = t.x + t.w;
        p.px = p.x;
      }
    }
  }
}

export { BONES, Char };
