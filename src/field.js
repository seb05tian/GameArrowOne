import { ARROW, FIELD, FIRE } from './balance.js';
import { S } from './state.js';
import { SFX } from './audio.js';
import { burst, floatText, impact } from './effects.js';

function makeField() {
  S.field = S.towers.flatMap((tower, i) => {
    const face = i === 0 ? 1 : -1;
    const front = i === 0 ? tower.x + tower.w - 18 : tower.x + 18;
    const middle = tower.x + tower.w / 2;
    return [
      { kind: 'wood', x: front, y: tower.y - 31, w: 24, h: 62, hp: FIELD.barricadeHp },
      { kind: 'oil', x: middle - face * 38, y: tower.y - 135, w: 36, h: 30, floor: tower.y },
      { kind: 'hay', x: middle - face * 67, y: tower.y - 14, w: 42, h: 28, burn: 0 },
    ];
  });
}
function ignite(prop, sound = true) {
  if (prop.burn || prop.spent) return;
  prop.burn = FIELD.hayBurn;
  burst(prop.x, prop.y, '#f29443', 18, 4);
  if (sound) SFX.fire();
}
function hitField(ar) {
  for (const p of S.field) {
    if (p.spent || p.falling || Math.abs(ar.x - p.x) > p.w / 2 || Math.abs(ar.y - p.y) > p.h / 2) continue;
    if (p.kind === 'hay') {
      if (ar.type === 'fire' || ar.type === 'pot') ignite(p, ar.type === 'fire');
      else continue;
    } else if (p.kind === 'wood') {
      p.hp -= ar.type === 'pot' ? ARROW.potWoodDamage : Math.hypot(ar.vx, ar.vy) * ar.owner.dmgMult;
      burst(ar.x, ar.y, '#c28a51', p.hp <= 0 ? 18 : 8, 5, true);
      if (p.hp <= 0) {
        SFX.crack();
        p.spent = true;
        impact(5, 0.035);
        floatText(p.x, p.y - 30, '¡Barricada rota!', '#ffd166');
      } else SFX.wood();
    } else {
      p.falling = true;
      p.drop = 0;
      p.vy = 0;
      burst(p.x, p.y, '#c99759', 9, 4);
      SFX.clank();
    }
    return p;
  }
  return null;
}
function updField() {
  for (const p of S.field) {
    if (p.spent) continue;
    if (p.falling) {
      p.vy += 0.42;
      p.drop += p.vy;
      if (p.y + p.drop >= p.floor - 7) {
        p.spent = true;
        SFX.oil();
        burst(p.x, p.floor - 7, '#b3833c', 22, 6);
        floatText(p.x, p.floor - 35, '¡Aceite!', '#f5c27a', true);
        for (const ch of S.chars) {
          if (!ch.dead && Math.abs(ch.x - p.x) <= FIELD.oilRadius && Math.abs(ch.y - p.floor) <= 14) {
            ch.damage(FIELD.oilDamage);
            floatText(ch.x, ch.y - 90, '−' + FIELD.oilDamage, '#ffcb8f', true);
          }
        }
      }
    }
    if (p.burn > 0) {
      if (S.t % 12 === 0) burst(p.x, p.y - 12, '#ef9b42', 2, 2);
      if (S.t % FIRE.tick === 0) {
        for (const ch of S.chars) {
          if (!ch.dead && Math.hypot(ch.x - p.x, ch.y - p.y) < FIELD.hayRadius) ch.burn = FIRE.duration;
        }
      }
      if (--p.burn === 0) p.spent = true;
    }
  }
}

export { makeField, hitField, updField, ignite };
