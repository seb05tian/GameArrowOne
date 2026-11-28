import { AI, FIRE, HIT_ZONES, PHYSICS, PLAYER, STAMINA } from './balance.js';
import { rand } from './utils.js';
import { S } from './state.js';
import { floatText, impact } from './effects.js';
import { onDeath } from './game.js';
import { BONES } from './skeleton.js';
import { refreshMass, stepBody } from './verlet.js';

/* ---------- Muñeco de trapo ---------- */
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
    this.injuries = { head: 0, torso: 0, arm: 0, leg: 0 };
    this.helmetMax = this.helmet;
    this.chestMax = this.chest;
    this.shieldMax = this.shieldHp;
    this.len = PHYSICS.lengths.map((len) => len * this.s);
    this.pts = this.targets().map((p) => ({ x: p.x, y: p.y, px: p.x, py: p.y }));
    refreshMass(this);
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
    return this.face === 1 ? this.aimLocal : Math.PI - this.aimLocal;
  }
  get aimLocal() {
    return this.aimL + (this.injuries.arm > 0 ? Math.sin(S.t * 0.28) * HIT_ZONES.arm.sway : 0);
  }
  get stunned() {
    return this.injuries.head > 0;
  }
  get chargeRate() {
    return this.injuries.arm > 0 ? HIT_ZONES.arm.charge : 1;
  }
  get dodgeScale() {
    return this.injuries.leg > 0 ? HIT_ZONES.leg.dodge : 1;
  }
  injure(region, x, y) {
    if (this.dead) return;
    const wound = HIT_ZONES[region];
    if (!this.injuries[region]) floatText(x, y - 22, wound.text, '#ffce90', true);
    this.injuries[region] = wound.ticks;
    if (region === 'head') this.draw = this.pending = this.charge = 0;
  }
  targets() {
    const s = this.s,
      f = this.face,
      X = this.x,
      Y = this.y;
    const P = (lx, ly) => ({ x: X + lx * f * s, y: Y + ly * s });
    const aim = this.aimLocal;
    const ca = Math.cos(aim),
      sa = Math.sin(aim),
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
    return [P(1, -88), P(-1, -75), P(0, -41), elF, haF, elB, haB, P(-8, -20), P(-11, 0), P(9, -20), P(12, 0)];
  }
  step(solids) {
    if (this.dodgeCool > 0) this.dodgeCool--;
    if (!this.dead && this.dodgeT > 0) {
      this.x += this.dodgeDx;
      this.dodgeT--;
    }
    if (!this.dead) this.muscle = Math.min(1, this.muscle + 0.022);
    const support = this.muscle * (this.injuries.torso > 0 ? HIT_ZONES.torso.support : 1);
    stepBody(this, this.dead ? null : this.targets(), solids, support);
    for (const part in this.injuries) if (this.injuries[part] > 0) this.injuries[part]--;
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

export { BONES, Char };
