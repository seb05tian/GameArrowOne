import { cv, scale } from './canvas.js';
import { STAMINA } from './balance.js';
import { clamp } from './utils.js';
import { audio } from './audio.js';
import { S, ammo, AMMO, usesBowControls } from './state.js';
import { shoot } from './combat.js';
import { renderAmmo, togglePause } from './ui.js';

/* ---------- Controles ---------- */
const keys = {};
const CAMPAIGN_KEYS = { up: 'KeyW', down: 'KeyS', fire: 'ShiftLeft' };
const ptr = { down: false, id: null, sx: 0, sy: 0, x: 0, y: 0, rmb: false, touchShield: false };
function toWorld(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
}
cv.addEventListener('pointerdown', (e) => {
  audio();
  if (e.button !== 0) return;
  if (ptr.down || S.state !== 'play' || !usesBowControls() || S.chars[0]?.dead) return;
  const p = toWorld(e);
  ptr.down = true;
  ptr.id = e.pointerId;
  ptr.sx = ptr.x = p.x;
  ptr.sy = ptr.y = p.y;
  try {
    cv.setPointerCapture(e.pointerId);
  } catch {}
});
cv.addEventListener('pointermove', (e) => {
  if (ptr.down && e.pointerId === ptr.id) {
    const p = toWorld(e);
    ptr.x = p.x;
    ptr.y = p.y;
  }
});
function release(e) {
  if (!ptr.down || e.pointerId !== ptr.id) return;
  const pl = S.chars[0];
  if (pl && e.type === 'pointerup') {
    const p = toWorld(e);
    ptr.x = p.x;
    ptr.y = p.y;
    updPlayerMouse(pl);
  }
  ptr.down = false;
  if (
    e.type === 'pointerup' &&
    S.state === 'play' &&
    usesBowControls() &&
    pl &&
    !pl.dead &&
    !pl.shield &&
    pl.cool <= 0 &&
    pl.pending > 0.08 &&
    (S.mode === 'training' || ammo[S.cur] > 0)
  ) {
    fireCampaign(pl, pl.pending);
  }
  if (pl) {
    pl.draw = 0;
    pl.pending = 0;
  }
}
cv.addEventListener('pointerup', release);
cv.addEventListener('pointercancel', release);
cv.addEventListener('lostpointercapture', release);
addEventListener('mousedown', (e) => {
  if (e.button === 2) ptr.rmb = true;
});
addEventListener('mouseup', (e) => {
  if (e.button === 2) ptr.rmb = false;
});
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  if (e.code !== 'Escape' && e.target instanceof Element && e.target.closest('input, select')) return;
  if (!e.repeat && (e.code === 'Escape' || e.code === 'KeyP')) {
    if (S.state === 'play' || S.state === 'paused') {
      e.preventDefault();
      togglePause();
      clearInput();
    }
    return;
  }
  if (S.state !== 'play') return;
  if (e.code === 'Space' && e.target instanceof Element && e.target.closest('button, summary')) return;
  keys[e.code] = true;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (usesBowControls()) {
    if (!e.repeat && (e.code === 'KeyA' || e.code === 'KeyD')) dodge(e.code === 'KeyA' ? -1 : 1);
    const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (i >= 0 && !S.chars[0].kind && (S.mode === 'training' || ammo[AMMO[i][0]] > 0)) {
      S.cur = AMMO[i][0];
      renderAmmo();
    }
  }
});
function selectedProjectile(pl) {
  if (pl.kind === 'crossbow') return 'bolt';
  if (pl.kind === 'potter') return 'pot';
  return S.cur;
}
function fireCampaign(pl, power) {
  if (!shoot(pl, power, selectedProjectile(pl))) return;
  if (S.mode !== 'campaign' || S.cur === 'normal') return;
  ammo[S.cur]--;
  if (ammo[S.cur] <= 0) S.cur = 'normal';
  renderAmmo();
}
function dodge(dir) {
  const pl = S.chars[0];
  if (S.state !== 'play' || !usesBowControls() || pl.dead || pl.dodgeCool > 0 || pl.stam < STAMINA.dodge) return;
  const t = pl.tower;
  const dest = clamp(pl.x + dir * STAMINA.distance * pl.dodgeScale, t.x + 22, t.x + t.w - 54);
  if (Math.abs(dest - pl.x) < 3) return;
  pl.dodgeT = STAMINA.ticks;
  pl.dodgeDx = (dest - pl.x) / pl.dodgeT;
  pl.dodgeCool = STAMINA.cooldown;
  pl.stam -= STAMINA.dodge;
}
document.getElementById('dodgeLeft').addEventListener('click', () => dodge(-1));
document.getElementById('dodgeRight').addEventListener('click', () => dodge(1));
addEventListener('keyup', (e) => {
  keys[e.code] = false;
});
function clearInput() {
  for (const k in keys) keys[k] = false;
  ptr.rmb = false;
  ptr.down = false;
  ptr.touchShield = false;
  for (const ch of S.chars) ch.draw = ch.pending = ch.charge = 0;
}
addEventListener('blur', clearInput);
document.getElementById('menuBtn').addEventListener('click', clearInput);
const shieldBtn = document.getElementById('shieldBtn');
shieldBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  shieldBtn.setPointerCapture(e.pointerId);
  ptr.touchShield = true;
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((ev) =>
  shieldBtn.addEventListener(ev, () => {
    ptr.touchShield = false;
  }),
);

function updPlayerMouse(pl) {
  if (pl.dead) return;
  const want = ptr.rmb || keys.Space || ptr.touchShield;
  pl.shield = want && !pl.tired && pl.stam > 0;
  if (pl.shield || pl.stunned) {
    pl.draw = 0;
    pl.pending = 0;
    pl.charge = 0;
    return;
  }
  if (ptr.down) {
    pl.charge = 0;
    const dx = ptr.sx - ptr.x,
      dy = ptr.sy - ptr.y,
      L = Math.hypot(dx, dy);
    if (L > 8) {
      pl.aimL = clamp(Math.atan2(dy, dx * pl.face), -1.45, 0.6);
      pl.pending = clamp(L / 240, 0, 1);
      pl.draw = pl.pending;
    } else {
      pl.pending = 0;
      pl.draw = 0;
    }
  } else updPlayerKeys(pl, CAMPAIGN_KEYS, true);
}
function updPlayerKeys(pl, k, campaign = false) {
  if (pl.dead) return;
  if (keys[k.up]) pl.aimL = clamp(pl.aimL - 0.025, -1.45, 0.6);
  if (keys[k.down]) pl.aimL = clamp(pl.aimL + 0.025, -1.45, 0.6);
  if (!campaign) pl.shield = !!keys[k.shield] && !pl.tired && pl.stam > 0;
  if (pl.shield || pl.stunned) {
    pl.charge = 0;
    pl.draw = 0;
    return;
  }
  if (keys[k.fire] && pl.cool <= 0) {
    pl.charge = Math.min(1, pl.charge + pl.chargeRate / 70);
    pl.draw = pl.charge;
  } else if (pl.charge > 0) {
    if (pl.charge > 0.08) {
      if (campaign) fireCampaign(pl, pl.charge);
      else shoot(pl, pl.charge, 'normal');
    }
    pl.charge = 0;
    pl.draw = 0;
  }
}

export { ptr, updPlayerMouse, updPlayerKeys, clearInput, selectedProjectile };
