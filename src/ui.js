import { audio, SFX, toggleMute, updateVolumes } from './audio.js';
import { CAMPAIGN, DIFFICULTIES, REGIONS, ROUTE, SHOP_COSTS, STAMINA } from './balance.js';
import { S, up, ammo, AMMO, progress, settings, applyMotion } from './state.js';
import { saveProgress } from './progress.js';
import { resetWorld, startCampaign, startDuel, startCoop, startBattle, checkpoint } from './game.js';

const SHOP = [
  { id: 'hp', prop: 'hp', level: 'lvHp', name: (n) => 'Vida máxima +' + n, detail: 'Cota de malla reforzada' },
  {
    id: 'dmg',
    prop: 'dmg',
    level: 'lvDmg',
    name: (n) => 'Daño +' + Math.round(n * 100) + ' %',
    detail: 'Arco de tejo mejor tensado',
  },
  { id: 'stam', prop: 'stam', level: 'lvStam', name: (n) => 'Estamina +' + n, detail: 'Aguantas más tras el escudo' },
  {
    id: 'helm',
    prop: 'helmet',
    once: true,
    name: () => 'Casco de hierro',
    detail: (n) => 'Desvía ' + n + ' flechas por batalla',
  },
  {
    id: 'chest',
    prop: 'chest',
    once: true,
    name: () => 'Peto de acero',
    detail: (n) => 'Desvía ' + n + ' flechas al torso',
  },
  { id: 'fire', name: (n) => 'Flechas de fuego ×' + n, detail: 'Queman al enemigo' },
  { id: 'pierce', name: (n) => 'Perforantes ×' + n, detail: 'Atraviesan la armadura' },
  { id: 'triple', name: (n) => 'Andanadas triples ×' + n, detail: 'Tres flechas en abanico' },
];
const cost = (item) => SHOP_COSTS[item.id][0] + SHOP_COSTS[item.id][1] * (up[item.level] || 0);
const starMarks = (n) => '★'.repeat(n) + '☆'.repeat(3 - n);
function shop(rw, previousId) {
  const items = SHOP.map((it) => {
    const owned = it.once && up[it.prop];
    const c = cost(it);
    const amount = SHOP_COSTS[it.id][2];
    const detail = typeof it.detail === 'function' ? it.detail(amount) : it.detail;
    return (
      '<button data-id="' +
      it.id +
      '" ' +
      (owned || S.coins < c ? 'disabled' : '') +
      '><span>' +
      (owned ? 'Comprado' : c + ' oro') +
      '</span><b>' +
      it.name(amount) +
      '</b>' +
      detail +
      '</button>'
    );
  }).join('');
  showOv(
    '<div class="panel"><h2>' +
      (rw ? '¡Victoria! +' + rw + ' de oro' : 'El herrero') +
      '</h2>' +
      '<p class="stars" aria-label="' +
      S.stars +
      ' de 3 estrellas">' +
      starMarks(S.stars) +
      '</p>' +
      '<p>Oro <span class="gold">' +
      S.coins +
      '</span> · Fuego ' +
      ammo.fire +
      ', perforantes ' +
      ammo.pierce +
      ', triples ' +
      ammo.triple +
      '</p><div class="shop">' +
      items +
      '</div>' +
      '<button class="btn" id="bNext">Siguiente batalla</button><button class="btn alt" id="bMap">Mapa</button></div>',
  );
  document.querySelectorAll('.shop button').forEach((b) =>
    b.addEventListener('click', () => {
      const it = SHOP.find((x) => x.id === b.dataset.id);
      const c = cost(it);
      if (S.coins < c || (it.once && up[it.prop])) return;
      S.coins -= c;
      const amount = SHOP_COSTS[it.id][2];
      if (it.level) {
        up[it.prop] += amount;
        up[it.level]++;
      } else if (it.once) up[it.prop] = 1;
      else ammo[it.id] += amount;
      checkpoint();
      SFX.pickup();
      shop(0, it.id);
    }),
  );
  if (previousId) ov.querySelector('[data-id="' + previousId + '"]:enabled')?.focus({ preventScroll: true });
  on('bNext', () => {
    S.wave++;
    startBattle();
  });
  on('bMap', () => campaignMap(() => shop(rw)));
}
function campaignMap(back = menu) {
  const cycle = Math.floor((progress.wave - 1) / ROUTE.length);
  let wave = cycle * ROUTE.length + 1;
  const route = REGIONS.map((region) => {
    const stages = region.foes
      .map(() => {
        const current = wave === progress.wave;
        const stars = progress.stars[wave];
        const html =
          '<li' +
          (current ? ' aria-current="step"' : '') +
          '><span>Batalla ' +
          wave +
          '</span><b>' +
          (stars
            ? '<span aria-label="' + stars + ' de 3 estrellas">' + starMarks(stars) + '</span>'
            : current
              ? 'Disponible'
              : 'Bloqueada') +
          '</b></li>';
        wave++;
        return html;
      })
      .join('');
    return '<li class="region ' + region.scene + '"><h3>' + region.name + '</h3><ol>' + stages + '</ol></li>';
  }).join('');
  showOv(
    '<div class="panel map"><h2>Mapa de campaña</h2>' +
      (cycle ? '<p>Campaña veterana · vuelta ' + (cycle + 1) + '</p>' : '') +
      '<ol class="route">' +
      route +
      '</ol><p class="star-rule">Una estrella por vencer, otra por conservar al menos el ' +
      Math.round(CAMPAIGN.starHp * 100) +
      ' % de vida y otra por acertar al menos el ' +
      Math.round(CAMPAIGN.starAccuracy * 100) +
      ' % de las flechas.</p>' +
      '<button class="btn" id="bMarch">' +
      (progress.wave > 1 ? 'Continuar' : 'Marchar') +
      '</button>' +
      '<button class="btn alt" id="bBack">Volver</button></div>',
  );
  on('bMarch', startCampaign);
  on('bBack', back);
}
function menu() {
  S.training?.close();
  S.training = null;
  resetWorld();
  S.chars = [];
  S.towers = [];
  S.region = null;
  S.windBase = 0.018;
  S.state = 'menu';
  S.mode = 'menu';
  show('ammo', false);
  show('shieldBtn', false);
  show('dodgeBtns', false);
  show('menuBtn', false);
  showOv(
    '<div class="panel title"><h1>Asedio de Trapo</h1>' +
      '<div class="mode-actions"><button class="btn" id="bCamp">Campaña</button>' +
      '<button class="btn alt" id="bDuel">Duelo local</button><button class="btn alt" id="bCoop">Cooperativo local</button></div>' +
      '<div class="secondary"><button id="bControls">Controles</button><button id="bSettings">Ajustes</button></div></div>',
  );
  on('bCamp', campaignMap);
  on('bDuel', startDuel);
  on('bCoop', startCoop);
  on('bControls', controls);
  on('bSettings', options);
}
let subpanel = false;
function backFromOptions() {
  if (S.state === 'paused') pause();
  else menu();
}
function controls() {
  subpanel = true;
  showOv(
    '<div class="panel"><h2>Controles</h2><div class="help">' +
      '<p><b>Campaña.</b> Arrastra hacia atrás y suelta para disparar. Con teclado, apunta con <kbd>W</kbd>/<kbd>S</kbd> ' +
      'y mantén <kbd>Mayús izq.</kbd> para tensar. Elige flecha con <kbd>1</kbd>–<kbd>4</kbd> o con los botones.</p>' +
      '<p><kbd>Espacio</kbd>, clic derecho o <b>Escudo</b> sirven para cubrirte. Esquiva con <kbd>A</kbd>/<kbd>D</kbd> ' +
      'o con las flechas táctiles. Cada paso consume ' +
      STAMINA.dodge +
      ' de estamina.</p>' +
      '<p>Los golpes en la cabeza aturden. Los de torso desestabilizan, los de brazo dificultan tensar y los de pierna acortan el paso. Los efectos desaparecen solos.</p>' +
      '<p><b>Duelo y cooperativo.</b> J1 apunta con <kbd>W</kbd>/<kbd>S</kbd>, tensa con <kbd>Mayús izq.</kbd> y se cubre con <kbd>A</kbd>. ' +
      'J2 usa <kbd>↑</kbd>/<kbd>↓</kbd>, <kbd>Mayús der.</kbd> y <kbd>→</kbd>. Suelta Mayús para disparar.</p>' +
      '<p><kbd>Esc</kbd> o <kbd>P</kbd> abre la pausa. Dispara a las bolsas de los cuervos para recogerlas antes de que caigan.</p>' +
      '</div><button class="btn" id="bBack">Volver</button></div>',
  );
  on('bBack', backFromOptions);
}
function options() {
  subpanel = true;
  const levels = Object.entries(DIFFICULTIES)
    .map(
      ([key, level]) =>
        '<option value="' +
        key +
        '"' +
        (settings.difficulty === key ? ' selected' : '') +
        '>' +
        level.label +
        '</option>',
    )
    .join('');
  showOv(
    '<div class="panel settings"><h2>Ajustes</h2><div class="settings-fields">' +
      '<label for="difficulty">Dificultad</label><select id="difficulty">' +
      levels +
      '</select>' +
      '<label for="effects">Volumen de efectos</label><input type="range" id="effects" min="0" max="100" value="' +
      settings.effects * 100 +
      '">' +
      '<label for="music">Volumen de música</label><input type="range" id="music" min="0" max="100" value="' +
      settings.music * 100 +
      '">' +
      '<label for="motionToggle">Reducir efectos</label><input type="checkbox" id="motionToggle"' +
      (S.reduced ? ' checked' : '') +
      '>' +
      '</div><p class="star-rule">La dificultad se aplica al iniciar la próxima batalla u oleada.</p>' +
      '<button class="btn" id="bBack">Volver</button></div>',
  );
  document.getElementById('difficulty').addEventListener('change', (e) => {
    settings.difficulty = e.target.value;
    saveProgress(progress);
  });
  for (const key of ['effects', 'music']) {
    const volume = document.getElementById(key);
    volume.addEventListener('input', () => {
      settings[key] = volume.valueAsNumber / 100;
      updateVolumes();
      saveProgress(progress);
    });
    if (key === 'effects') volume.addEventListener('change', SFX.pickup);
  }
  document.getElementById('motionToggle').addEventListener('change', (e) => {
    settings.motion = e.target.checked;
    applyMotion();
    saveProgress(progress);
  });
  on('bBack', backFromOptions);
}
function pause() {
  subpanel = false;
  S.state = 'paused';
  showOv(
    '<div class="panel pause"><h2>En pausa</h2>' +
      '<button class="btn" id="bResume">Continuar</button><button class="btn alt" id="bMenu">Salir al menú</button>' +
      '<div class="secondary"><button id="bControls">Controles</button>' +
      (S.training ? '' : '<button id="bSettings">Ajustes</button>') +
      '</div></div>',
  );
  on('bResume', togglePause);
  on('bMenu', menu);
  on('bControls', controls);
  on('bSettings', options);
}
function togglePause() {
  if (S.state === 'paused') {
    if (subpanel) {
      pause();
      return;
    }
    S.state = 'play';
    hideOv();
  } else if (S.state === 'play') pause();
}
const ov = document.getElementById('ov');
const hudControls = ['ammo', 'shieldBtn', 'dodgeBtns', 'menuBtn', 'muteBtn'];
function showOv(h) {
  ov.innerHTML = h;
  ov.classList.remove('hidden');
  for (const id of hudControls) document.getElementById(id).inert = true;
  S.training?.setInactive(true);
  const b = ov.querySelector('.btn');
  if (b) b.focus({ preventScroll: true });
}
function hideOv() {
  ov.classList.add('hidden');
  ov.innerHTML = '';
  for (const id of hudControls) document.getElementById(id).inert = false;
  S.training?.setInactive(false);
  document.getElementById('c').focus({ preventScroll: true });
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
  const focused = ammoEl.contains(document.activeElement);
  ammoEl.innerHTML = AMMO.map(([k, n], i) => {
    const count = S.training ? Infinity : ammo[k];
    return (
      '<button data-a="' +
      k +
      '" aria-pressed="' +
      (S.cur === k) +
      '" class="' +
      (S.cur === k ? 'on' : '') +
      '" ' +
      (count > 0 ? '' : 'disabled') +
      '>' +
      n +
      ' <b>' +
      (count === Infinity ? '∞' : count) +
      '</b><small>' +
      (i + 1) +
      '</small></button>'
    );
  }).join('');
  if (focused) ammoEl.querySelector('[data-a="' + S.cur + '"]').focus({ preventScroll: true });
}
ammoEl.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b && (S.training || ammo[b.dataset.a] > 0)) {
    S.cur = b.dataset.a;
    if (e.detail > 0) b.blur();
    renderAmmo();
  }
});
document.getElementById('menuBtn').addEventListener('click', togglePause);
const muteBtn = document.getElementById('muteBtn');
muteBtn.addEventListener('click', () => {
  audio();
  const muted = toggleMute();
  muteBtn.textContent = muted ? 'Silenciado' : 'Silenciar';
  muteBtn.setAttribute('aria-pressed', String(muted));
});

export { showOv, hideOv, on, show, renderAmmo, menu, shop, togglePause };
