// Los barridos usan un desplazamiento del paso. El contacto se expresa en [0, 1].
function castCircle(ray, x, y, radius) {
  const fx = ray.x - x;
  const fy = ray.y - y;
  const c = fx * fx + fy * fy - radius * radius;
  if (c <= 0) return 0;
  const b = fx * ray.dx + fy * ray.dy;
  if (b >= 0) return Infinity;
  const a = ray.dx * ray.dx + ray.dy * ray.dy;
  const disc = b * b - a * c;
  if (disc < 0) return Infinity;
  const t = (-b - Math.sqrt(disc)) / a;
  return t <= 1 ? t : Infinity;
}

function castBox(ray, left, top, right, bottom) {
  const { x, y, dx, dy } = ray;
  if ((!dx && (x < left || x > right)) || (!dy && (y < top || y > bottom))) return null;
  const nearX = dx ? ((dx > 0 ? left : right) - x) / dx : -Infinity;
  const nearY = dy ? ((dy > 0 ? top : bottom) - y) / dy : -Infinity;
  const farX = dx ? ((dx > 0 ? right : left) - x) / dx : Infinity;
  const farY = dy ? ((dy > 0 ? bottom : top) - y) / dy : Infinity;
  const t = Math.max(nearX, nearY);
  const exit = Math.min(farX, farY);
  if (t > exit || exit < 0 || t > 1) return null;
  if (t < 0) {
    const depth = Math.min(x - left, right - x, y - top, bottom - y);
    if (depth === y - top) return { t: 0, nx: 0, ny: -1, depth };
    if (depth === x - left) return { t: 0, nx: -1, ny: 0, depth };
    if (depth === right - x) return { t: 0, nx: 1, ny: 0, depth };
    return { t: 0, nx: 0, ny: 1, depth };
  }
  return nearX > nearY ? { t, nx: -Math.sign(dx), ny: 0, depth: 0 } : { t, nx: 0, ny: -Math.sign(dy), depth: 0 };
}

function castCapsule(ray, a, b, radius) {
  const endX = ray.x + ray.dx;
  const endY = ray.y + ray.dy;
  if (
    Math.max(ray.x, endX) < Math.min(a.x, b.x) - radius ||
    Math.min(ray.x, endX) > Math.max(a.x, b.x) + radius ||
    Math.max(ray.y, endY) < Math.min(a.y, b.y) - radius ||
    Math.min(ray.y, endY) > Math.max(a.y, b.y) + radius
  )
    return Infinity;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (!len) return castCircle(ray, a.x, a.y, radius);
  const ux = dx / len;
  const uy = dy / len;
  const x = ray.x - a.x;
  const y = ray.y - a.y;
  const local = {
    x: x * ux + y * uy,
    y: y * ux - x * uy,
    dx: ray.dx * ux + ray.dy * uy,
    dy: ray.dy * ux - ray.dx * uy,
  };
  const band = castBox(local, 0, -radius, len, radius);
  return Math.min(band?.t ?? Infinity, castCircle(ray, a.x, a.y, radius), castCircle(ray, b.x, b.y, radius));
}

export { castBox, castCapsule, castCircle };
