import { audio, SFX, toggleMute } from './audio.js';
import { S, up, ammo, AMMO } from './state.js';
import { resetWorld, startCampaign, startDuel, startBattle } from './game.js';

const SHOP = [
  {
    id: 'hp',
    n: 'Vida máxima +20',
    d: 'Cota de malla reforzada',
    c: () => 40 + up.lvHp * 30,
    buy: () => {
      up.hp += 20;
      up.lvHp++;
    },
  },
  {
    id: 'dmg',
    n: 'Daño +15 %',
    d: 'Arco de tejo mejor tensado',
    c: () => 50 + up.lvDmg * 35,
    buy: () => {
      up.dmg += 0.15;
      up.lvDmg++;
    },
  },
  {
    id: 'stam',
    n: 'Estamina +25',
    d: 'Aguantas más tras el escudo',
    c: () => 35 + up.lvStam * 25,
    buy: () => {
      up.stam += 25;
      up.lvStam++;
    },
  },
  {
    id: 'helm',
    n: 'Casco de hierro',
    d: 'Desvía 2 flechas por batalla',
    c: () => 60,
    buy: () => {
      up.helmet = 1;
    },
    once: () => up.helmet,
  },
  {
    id: 'chest',
    n: 'Peto de acero',
    d: 'Desvía 3 flechas al torso',
    c: () => 90,
    buy: () => {
      up.chest = 1;
    },
    once: () => up.chest,
  },
  {
    id: 'fire',
    n: 'Flechas de fuego ×3',
    d: 'Queman durante 3 segundos',
    c: () => 30,
    buy: () => {
      ammo.fire += 3;
    },
  },
  {
    id: 'pierce',
    n: 'Flechas perforantes ×3',
    d: 'Atraviesan la armadura',
    c: () => 35,
    buy: () => {
      ammo.pierce += 3;
    },
  },
  {
    id: 'triple',
    n: 'Andanada triple ×3',
    d: 'Tres flechas en abanico',
    c: () => 40,
    buy: () => {
      ammo.triple += 3;
    },
  },
];
function shop(rw) {
  const items = SHOP.map((it) => {
    const owned = it.once && it.once();
    const c = it.c();
    return `<button data-id="${it.id}" ${owned || S.coins < c ? 'disabled' : ''}><span>${owned ? '✔' : c + ' oro'}</span><b>${it.n}</b>${it.d}</button>`;
  }).join('');
  showOv(
    `<div class="panel"><h2>${rw ? '¡Victoria! +' + rw + ' de oro' : 'El herrero'}</h2><p>Oro: <span class="gold">${S.coins}</span> · Flechas: fuego ${ammo.fire}, perforantes ${ammo.pierce}, triples ${ammo.triple}</p><div class="shop">${items}</div><button class="btn" id="bNext">Siguiente batalla</button></div>`,
  );
  document.querySelectorAll('.shop button').forEach((b) =>
    b.addEventListener('click', () => {
      const it = SHOP.find((x) => x.id === b.dataset.id);
      const c = it.c();
      if (S.coins >= c && !(it.once && it.once())) {
        S.coins -= c;
        it.buy();
        SFX.pickup();
        shop(0);
      }
    }),
  );
  on('bNext', () => {
    S.wave++;
    startBattle();
  });
}
function menu() {
  resetWorld();
  S.chars = [];
  S.towers = [];
  S.windBase = 0.018;
  S.state = 'menu';
  S.mode = 'menu';
  show('ammo', false);
  show('shieldBtn', false);
  show('menuBtn', false);
  showOv(`<div class="panel title"><h1>Asedio de Trapo</h1>
 <button class="btn" id="bCamp">Campaña</button><button class="btn alt" id="bDuel">Duelo · 2 jugadores</button>
 <div class="help">
 <p><b>Campaña:</b> pulsa y arrastra <i>hacia atrás</i>, como una honda, y suelta para disparar. <kbd>Clic derecho</kbd> o <kbd>Espacio</kbd>: levantar el escudo (gasta estamina). <kbd>1</kbd>–<kbd>4</kbd>: tipo de flecha.</p>
 <p><b>Duelo en el mismo teclado:</b> J1 <kbd>W</kbd>/<kbd>S</kbd> apuntar, mantener <kbd>Shift izq.</kbd> para tensar y soltar, <kbd>A</kbd> escudo · J2 <kbd>↑</kbd>/<kbd>↓</kbd> apuntar, <kbd>Shift der.</kbd> tensar, <kbd>→</kbd> escudo.</p>
 <p><b>Consejos:</b> las banderas marcan el viento, que desvía las flechas. Los cascos y petos desvían los disparos: rómpelos primero o usa flechas perforantes. Dispara a los cuervos: llevan pan, pociones u oro.</p>
 </div></div>`);
  on('bCamp', startCampaign);
  on('bDuel', startDuel);
}
function togglePause() {
  if (S.state === 'paused') {
    S.state = 'play';
    hideOv();
    document.getElementById('c').focus();
  } else if (S.state === 'play') {
    S.state = 'paused';
    showOv(`<div class="panel pause"><h2>En pausa</h2>
      <button class="btn" id="bResume">Continuar</button><button class="btn alt" id="bMenu">Salir al menú</button>
      <label class="motion"><input type="checkbox" id="motionToggle" ${S.reduced ? 'checked' : ''}> Reducir efectos</label></div>`);
    on('bResume', togglePause);
    on('bMenu', menu);
    document.getElementById('motionToggle').addEventListener('change', (e) => {
      S.motionOverride = S.reduced = e.target.checked;
      document.documentElement.classList.toggle('reduce-effects', S.reduced);
      if (S.reduced) {
        S.shake = 0;
        S.hitStop = 0;
        for (const ch of S.chars) ch.flash = 0;
      }
    });
  }
}
const ov = document.getElementById('ov');
function showOv(h) {
  ov.innerHTML = h;
  ov.classList.remove('hidden');
  document.getElementById('ammo').inert = true;
  document.getElementById('shieldBtn').inert = true;
  document.getElementById('menuBtn').inert = true;
  const b = ov.querySelector('.btn');
  if (b) b.focus({ preventScroll: true });
}
function hideOv() {
  ov.classList.add('hidden');
  ov.innerHTML = '';
  document.getElementById('ammo').inert = false;
  document.getElementById('shieldBtn').inert = false;
  document.getElementById('menuBtn').inert = false;
}
function on(id, f) {
  const el = document.getElementById(id);
  if (el)
    el.addEventListener('click', () => {
      audio();
      f();
    });
}
function show(id, v) {
  document.getElementById(id).classList.toggle('hidden', !v);
}
const ammoEl = document.getElementById('ammo');
function renderAmmo() {
  ammoEl.innerHTML = AMMO.map(
    ([k, n], i) =>
      `<button data-a="${k}" aria-pressed="${S.cur === k}" class="${S.cur === k ? 'on' : ''}" ${ammo[k] > 0 ? '' : 'disabled'}>${n} <b>${ammo[k] === Infinity ? '∞' : ammo[k]}</b><small>${i + 1}</small></button>`,
  ).join('');
}
ammoEl.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && ammo[b.dataset.a] > 0) {
    S.cur = b.dataset.a;
    renderAmmo();
    if (e.detail === 0) ammoEl.querySelector(`[data-a="${S.cur}"]`).focus();
  }
});
document.getElementById('menuBtn').addEventListener('click', togglePause);
const muteBtn = document.getElementById('muteBtn');
muteBtn.addEventListener('click', () => {
  audio();
  muteBtn.textContent = 'Sonido: ' + (toggleMute() ? 'no' : 'sí');
});

export { showOv, hideOv, on, show, renderAmmo, menu, shop, togglePause };
