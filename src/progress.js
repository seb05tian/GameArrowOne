import { CAMPAIGN, DIFFICULTIES, PLAYER, STOCK } from './balance.js';

const KEY = 'asedio-de-trapo-v1';
const DEFAULT_SETTINGS = { difficulty: 'normal', effects: 0.8, music: 0.45, motion: null };
const numericRecord = (value, defaults, valid) =>
  Object.fromEntries(
    Object.entries(defaults).map(([key, fallback]) => [key, valid(value?.[key], key) ? value[key] : fallback]),
  );

function loadProgress() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {}
  const stars = Object.fromEntries(
    Object.entries(saved?.stars || {}).filter(
      ([key, value]) => /^[1-9]\d*$/.test(key) && Number.isInteger(value) && value >= 1 && value <= 3,
    ),
  );
  const stock = { fire: STOCK.fire, pierce: STOCK.pierce, triple: STOCK.triple };
  const nonNegative = (n) => Number.isSafeInteger(n) && n >= 0;
  const settings = { ...DEFAULT_SETTINGS };
  if (Object.hasOwn(DIFFICULTIES, saved?.settings?.difficulty)) settings.difficulty = saved.settings.difficulty;
  for (const key of ['effects', 'music']) {
    const value = saved?.settings?.[key];
    if (Number.isFinite(value) && value >= 0 && value <= 1) settings[key] = value;
  }
  if (typeof saved?.settings?.motion === 'boolean') settings.motion = saved.settings.motion;
  return {
    wave: nonNegative(saved?.wave) && saved.wave > 0 ? saved.wave : 1,
    coins: nonNegative(saved?.coins) ? saved.coins : 0,
    up: numericRecord(saved?.up, PLAYER, (n, key) =>
      ['hp', 'stam', 'dmg'].includes(key) ? Number.isFinite(n) && n > 0 : nonNegative(n),
    ),
    stock: numericRecord(saved?.stock, stock, nonNegative),
    stars,
    settings,
  };
}
function saveProgress(progress) {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {}
}
function starsFor(hp, maxHp, hits, shots) {
  return 1 + Number(hp / maxHp >= CAMPAIGN.starHp) + Number(shots > 0 && hits / shots >= CAMPAIGN.starAccuracy);
}

export { loadProgress, saveProgress, starsFor };
