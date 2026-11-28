const element = {
  style: {},
  classList: { toggle() {} },
  getContext: () => ({}),
  addEventListener() {},
};
Object.assign(globalThis, {
  document: { getElementById: () => element, documentElement: element },
  window: { devicePixelRatio: 1 },
  innerWidth: 1600,
  innerHeight: 900,
  matchMedia: () => ({ matches: true, addEventListener() {} }),
  addEventListener() {},
  Path2D: class {
    moveTo() {}
    lineTo() {}
    closePath() {}
  },
});
const { S } = await import('../src/state.js');
const { Char, BONES } = await import('../src/ragdoll.js');
const { updArrow, shoot } = await import('../src/combat.js');
const { step } = await import('../src/game.js');

function arena() {
  const left = { x: 100, y: 540, w: 192 };
  const right = { x: 1200, y: 540, w: 192 };
  const make = (tower, face, ctrl) =>
    new Char({
      tower,
      x: tower.x + 96,
      y: tower.y,
      s: 1,
      face,
      ctrl,
      maxHp: 360,
      dmgMult: 1,
      helmet: 0,
      chest: 0,
      shieldHp: 0,
    });
  const player = make(left, 1, 'mouse');
  const enemy = make(right, -1, 'dummy');
  Object.assign(S, {
    mode: 'training',
    state: 'play',
    t: 0,
    wind: 0,
    windBase: 0,
    ravenT: Infinity,
    reduced: true,
    towers: [left, right],
    chars: [player, enemy],
    arrows: [],
    parts: [],
    debris: [],
    texts: [],
    ravens: [],
    bags: [],
    field: [],
  });
  return { player, enemy };
}

function fire(owner, x, y, vx, type = 'normal') {
  const arrow = { owner, x, y, vx, vy: type === 'bolt' ? -0.075 : -0.32, type, ang: 0, t: 0, state: 'fly' };
  updArrow(arrow);
  return arrow;
}

export { S, BONES, arena, fire, shoot, step };
