/* ---------- Estado ---------- */
import { PLAYER, STOCK, AI } from './balance.js';
import { loadProgress } from './progress.js';

const progress = loadProgress();
const settings = progress.settings;
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const S = {
  mode: 'menu',
  training: null,
  cur: 'normal',
  state: 'menu',
  wave: 1,
  coins: 0,
  wind: 0,
  windBase: 0,
  arrows: [],
  debris: [],
  parts: [],
  texts: [],
  ravens: [],
  field: [],
  bags: [],
  region: null,
  towers: [],
  chars: [],
  slowT: 0,
  hitStop: 0,
  shake: 0,
  zoom: 0,
  defeated: null,
  reduced: settings.motion ?? motionPreference.matches,
  shots: 0,
  hits: 0,
  stars: 0,
  ravenT: 300,
  score: [0, 0],
  t: 0,
  endT: 0,
  banner: '',
  bannerT: 0,
  aiErr: AI.aimError,
  windKnow: AI.windKnowledge,
  shieldSkill: AI.shieldChance,
};
const usesBowControls = () => S.mode === 'campaign' || S.mode === 'training';
function applyMotion() {
  S.reduced = settings.motion ?? motionPreference.matches;
  document.documentElement.classList.toggle('reduce-effects', S.reduced);
  if (S.reduced) {
    S.shake = S.hitStop = 0;
    for (const ch of S.chars) ch.flash = 0;
  }
}
motionPreference.addEventListener('change', () => {
  applyMotion();
  const toggle = document.getElementById('motionToggle');
  if (toggle) toggle.checked = S.reduced;
});
applyMotion();
const up = { ...PLAYER };
const ammo = { ...STOCK };
const AMMO = [
  ['normal', 'Normal'],
  ['fire', 'Fuego'],
  ['pierce', 'Perforante'],
  ['triple', 'Triple'],
];

export { S, up, ammo, AMMO, progress, settings, applyMotion, usesBowControls };
