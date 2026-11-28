const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
function segDist(x, y, a, b) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const L = dx * dx + dy * dy || 1e-6;
  let t = ((x - a.x) * dx + (y - a.y) * dy) / L;
  t = clamp(t, 0, 1);
  return Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
}

export { rand, clamp, segDist };
