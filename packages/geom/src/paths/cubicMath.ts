import { cubicEvalAt, splitCubicAt, type CubicCoords } from '../curve';

/** A 2D point, the shape the point-taking path helpers read and return. */
export interface Point { x: number; y: number; }

/** Point on the cubic Bezier (p0, p1, p2, p3) at parameter t. The point-shaped
 *  face of geom's `cubicEvalAt`. */
export function cubicPointAt(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const [x, y] = cubicEvalAt(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, t);
  return { x, y };
}

/** De Casteljau subdivision of a cubic at parameter t. The point-shaped face
 *  of geom's `splitCubicAt`; `left[3]` and `right[0]` are the point at t. */
export function splitCubicPoints(
  p0: Point, p1: Point, p2: Point, p3: Point,
  t: number,
): { left: [Point, Point, Point, Point]; right: [Point, Point, Point, Point] } {
  const [l, r] = splitCubicAt(p0.x, p0.y, p1.x, p1.y, p2.x, p2.y, p3.x, p3.y, t);
  const quad = (c: CubicCoords): [Point, Point, Point, Point] =>
    [{ x: c[0], y: c[1] }, { x: c[2], y: c[3] }, { x: c[4], y: c[5] }, { x: c[6], y: c[7] }];
  return { left: quad(l), right: quad(r) };
}

/** Unit direction of travel along the cubic (p0, p1, p2, p3) at t, or null for one that never moves. Where the
 *  derivative vanishes (a handle on its end, a cusp, a reversal), the next derivative that does not gives the travel
 *  just after t, or just before it when `arriving` (except at t = 0) or at t = 1. */
export function cubicTravelAt(p0: Point, p1: Point, p2: Point, p3: Point, t: number, arriving = false): Point | null {
  const ax = p1.x - p0.x, ay = p1.y - p0.y;
  const bx = p2.x - p1.x, by = p2.y - p1.y;
  const cx = p3.x - p2.x, cy = p3.y - p2.y;
  const eps = Number.EPSILON * (Math.hypot(ax, ay) + Math.hypot(bx, by) + Math.hypot(cx, cy));
  const u = 1 - t;
  const along = (x: number, y: number, sign: number): Point | null => {
    const l = Math.hypot(x, y);
    return l > (t === 0 || t === 1 ? 0 : eps) ? { x: (sign * x) / l, y: (sign * y) / l } : null;
  };
  // Each derivative up to a positive factor: B' / 3, B'' / 6, B''' / 6.
  return along(u * u * ax + 2 * u * t * bx + t * t * cx, u * u * ay + 2 * u * t * by + t * t * cy, 1)
    ?? along(u * (bx - ax) + t * (cx - bx), u * (by - ay) + t * (cy - by), (arriving && t > 0) || t >= 1 ? -1 : 1)
    ?? along(cx - 2 * bx + ax, cy - 2 * by + ay, 1);
}

/** The controls' distances along and across the chord, in path units. */
export function cubicChordControls(c: CubicCoords) {
  const dx = c[6] - c[0], dy = c[7] - c[1];
  const length = Math.hypot(dx, dy);
  if (!(length > 0)) return null;
  const ux = dx / length, uy = dy / length;
  const project = (x: number, y: number) => ({
    along: (x - c[0]) * ux + (y - c[1]) * uy,
    off: Math.abs((x - c[0]) * uy - (y - c[1]) * ux),
  });
  return { length, a: project(c[2], c[3]), b: project(c[4], c[5]) };
}
