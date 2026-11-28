/* ---------- Estado ---------- */
const S = {
  mode: 'menu',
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
  towers: [],
  chars: [],
  timeScale: 1,
  slowT: 0,
  ravenT: 300,
  score: [0, 0],
  t: 0,
  endT: 0,
  banner: '',
  bannerT: 0,
  aiErr: 0.1,
  windKnow: 0.2,
  shieldSkill: 0.3,
};
const up = { hp: 100, dmg: 1, stam: 100, helmet: 0, chest: 0, lvHp: 0, lvDmg: 0, lvStam: 0 };
const ammo = { normal: Infinity, fire: 3, pierce: 2, triple: 2 };
const AMMO = [
  ['normal', 'Normal'],
  ['fire', 'Fuego'],
  ['pierce', 'Perforante'],
  ['triple', 'Triple'],
];

export { S, up, ammo, AMMO };
