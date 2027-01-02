import type { Point } from '../paths/cubicMath';

/**
 * The point `map` sends to `target`, found by Newton steps from `guess` through
 * the map's local Jacobian, each halved until it shrinks the miss, until the
 * miss is within `tolerance`. Where the map flattens the plane onto a line, a
 * step goes along the direction it still moves in. A smooth map that turns the
 * shape any amount converges in a few steps. Returns the point with the
 * smallest miss found.
 */
export function unwarpPoint(
  map: (p: Point) => Point,
  target: Point,
  guess: Point = target,
  tolerance = 1e-3,
): Point {
  const missAt = (p: Point) => {
    const at = map(p);
    return { x: targetX - at.x, y: targetY - at.y };
  };
  const targetX = target.x, targetY = target.y;
  let p = { x: guess.x, y: guess.y };
  let e = missAt(p);
  let miss = Math.hypot(e.x, e.y);
  /** Where the longest halving of the step `(sx, sy)` that shrinks the miss lands, or null when none does. */
  const shorten = (sx: number, sy: number) => {
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return null;
    for (let t = 1; t > 1e-6; t /= 2) {
      const q = { x: p.x + t * sx, y: p.y + t * sy };
      const f = missAt(q);
      const m = Math.hypot(f.x, f.y);
      if (m < miss) return { p: q, e: f, miss: m };
    }
    return null;
  };
  const probe = () => {
    const radius = Math.max(miss, Math.max(Math.abs(p.x), Math.abs(p.y), 1) * 1e-6);
    for (let scale = 1; scale <= 1024; scale *= 2) {
      for (const distance of scale === 1 ? [radius] : [radius / scale, radius * scale]) {
        for (let direction = 0; direction < 8; direction++) {
          const angle = direction * Math.PI / 4;
          const q = { x: p.x + distance * Math.cos(angle), y: p.y + distance * Math.sin(angle) };
          const f = missAt(q);
          const m = Math.hypot(f.x, f.y);
          if (m < miss) return { p: q, e: f, miss: m };
        }
      }
    }
    return null;
  };
  for (let k = 0; k < 50 && miss > tolerance; k++) {
    // Each axis steps by its own scale, so a far-off x does not coarsen the derivative along y.
    const dx = 1e-6 * Math.max(1, Math.abs(p.x)), dy = 1e-6 * Math.max(1, Math.abs(p.y));
    const { x: ax, y: ay } = map({ x: p.x + dx, y: p.y });
    const { x: bx, y: by } = map({ x: p.x - dx, y: p.y });
    const { x: cx, y: cy } = map({ x: p.x, y: p.y + dy });
    const { x: ex, y: ey } = map({ x: p.x, y: p.y - dy });
    const j00 = (ax - bx) / (2 * dx), j10 = (ay - by) / (2 * dx);
    const j01 = (cx - ex) / (2 * dy), j11 = (cy - ey) / (2 * dy);
    const det = j00 * j11 - j01 * j10;
    const size = j00 * j00 + j01 * j01 + j10 * j10 + j11 * j11;
    const newton = shorten((j11 * e.x - j01 * e.y) / det, (j00 * e.y - j10 * e.x) / det);
    // Where the map folds flat here, Newton's step is noise: the least-squares step goes along the one direction it still moves in.
    const flat = shorten((j00 * e.x + j10 * e.y) / size, (j01 * e.x + j11 * e.y) / size);
    const next = newton && flat ? (flat.miss < newton.miss ? flat : newton) : newton ?? flat ?? probe();
    if (!next) break;
    ({ p, e, miss } = next);
  }
  return p;
}
