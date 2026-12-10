/**
 * A query region for the region-vs-path hit tests in `pathHitTest.ts`: a rect
 * or a closed polygon, its boundary counted in. A segment meets a region when
 * they share any point, enters it when some stretch of it lies in the open
 * interior, and leaves it when some stretch lies outside the region and its
 * boundary.
 */
import type { Rect } from './box';
import type { Point } from './paths/cubicMath';
import { pointSegmentDistance2 } from './points2';
import { polygonContainsPoint, segmentsCross } from './polyline';

/** A closed region: the ring of its boundary, interleaved, the closing edge implicit. */
export interface HitRegion {
  readonly ring: readonly number[];
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  /** In the region or on its boundary. */
  covers(x: number, y: number): boolean;
  /** In the open interior. */
  inside(x: number, y: number): boolean;
  /** A point of the open interior, or null for a region with none. */
  interiorPoint(): Point | null;
}

/** `r` as a region, its edges counted in; a negative width or height names it from its other corner. */
export function rectRegion(r: Rect): HitRegion {
  const minX = Math.min(r.x, r.x + r.width), maxX = Math.max(r.x, r.x + r.width);
  const minY = Math.min(r.y, r.y + r.height), maxY = Math.max(r.y, r.y + r.height);
  return {
    ring: [minX, minY, maxX, minY, maxX, maxY, minX, maxY],
    minX, minY, maxX, maxY,
    covers: (x, y) => x >= minX && x <= maxX && y >= minY && y <= maxY,
    inside: (x, y) => x > minX && x < maxX && y > minY && y < maxY,
    interiorPoint: () => (minX < maxX && minY < maxY ? { x: (minX + maxX) / 2, y: (minY + maxY) / 2 } : null),
  };
}

/** The closed `polygon` (even-odd) as a region, its edges counted in. */
export function polygonRegion(polygon: readonly Point[]): HitRegion {
  const ring = new Array<number>(polygon.length * 2);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  polygon.forEach((p, i) => {
    ring[i * 2] = p.x;
    ring[i * 2 + 1] = p.y;
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  });
  return {
    ring, minX, minY, maxX, maxY,
    covers: (x, y) => polygonContainsPoint(ring, x, y) || onRing(ring, x, y),
    inside: (x, y) => polygonContainsPoint(ring, x, y) && !onRing(ring, x, y),
    interiorPoint: () => ringInteriorPoint(ring),
  };
}

/** Whether (x, y) lies on an edge of the ring, its closing edge included. */
export function onRing(ring: readonly number[], x: number, y: number): boolean {
  const n = ring.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    if (pointSegmentDistance2(x, y, ring[i], ring[i + 1], ring[j], ring[j + 1]) === 0) return true;
  }
  return false;
}

/** A point inside the ring: the middle of the first span a horizontal line between two vertex heights cuts. */
function ringInteriorPoint(ring: readonly number[]): Point | null {
  const n = ring.length;
  if (n < 6) return null;
  let lo = Infinity, next = Infinity;
  for (let i = 1; i < n; i += 2) lo = Math.min(lo, ring[i]);
  for (let i = 1; i < n; i += 2) if (ring[i] > lo) next = Math.min(next, ring[i]);
  if (next === Infinity) return null;
  const y = (lo + next) / 2;
  const xs: number[] = [];
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const ay = ring[i + 1], by = ring[j + 1];
    if ((ay > y) === (by > y)) continue;
    xs.push(ring[i] + ((ring[j] - ring[i]) * (y - ay)) / (by - ay));
  }
  xs.sort((a, b) => a - b);
  return xs.length >= 2 && xs[0] < xs[1] ? { x: (xs[0] + xs[1]) / 2, y } : null;
}

/** Whether the segment shares a point with the region, boundary included. */
export function segmentMeets(q: HitRegion, ax: number, ay: number, bx: number, by: number): boolean {
  if (Math.max(ax, bx) < q.minX || Math.min(ax, bx) > q.maxX || Math.max(ay, by) < q.minY || Math.min(ay, by) > q.maxY) {
    return false;
  }
  if (q.covers(ax, ay) || q.covers(bx, by)) return true;
  const r = q.ring, n = r.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    if (segmentsCross(ax, ay, bx, by, r[i], r[i + 1], r[j], r[j + 1])) return true;
  }
  return false;
}

/** Whether some stretch of the segment lies in the region's open interior. */
export function segmentEnters(q: HitRegion, ax: number, ay: number, bx: number, by: number): boolean {
  if (Math.max(ax, bx) <= q.minX || Math.min(ax, bx) >= q.maxX || Math.max(ay, by) <= q.minY || Math.min(ay, by) >= q.maxY) {
    return false;
  }
  return somePiece(q, ax, ay, bx, by, q.inside);
}

/** Whether some stretch of the segment lies outside the region and its boundary. */
export function segmentLeaves(q: HitRegion, ax: number, ay: number, bx: number, by: number): boolean {
  if (!q.covers(ax, ay) || !q.covers(bx, by)) return true;
  return somePiece(q, ax, ay, bx, by, (x, y) => !q.covers(x, y));
}

/**
 * Cut the segment wherever it meets the region's boundary and ask `test` of
 * each piece's midpoint: between two cuts a piece lies wholly inside, wholly
 * outside, or along the boundary.
 */
function somePiece(
  q: HitRegion, ax: number, ay: number, bx: number, by: number, test: (x: number, y: number) => boolean,
): boolean {
  const ux = bx - ax, uy = by - ay;
  const len2 = ux * ux + uy * uy;
  if (len2 === 0) return test(ax, ay);
  const cuts = [0, 1];
  const along = (x: number, y: number): void => {
    const t = ((x - ax) * ux + (y - ay) * uy) / len2;
    if (t > 0 && t < 1) cuts.push(t);
  };
  const r = q.ring, n = r.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    const cx = r[i], cy = r[i + 1], vx = r[j] - cx, vy = r[j + 1] - cy;
    const den = ux * vy - uy * vx;
    const wx = cx - ax, wy = cy - ay;
    if (den !== 0) {
      const t = (wx * vy - wy * vx) / den, s = (wx * uy - wy * ux) / den;
      if (t > 0 && t < 1 && s >= 0 && s <= 1) cuts.push(t);
    } else if (wx * uy - wy * ux === 0) {
      along(cx, cy);
      along(r[j], r[j + 1]);
    }
  }
  cuts.sort((a, b) => a - b);
  for (let k = 1; k < cuts.length; k++) {
    if (cuts[k] === cuts[k - 1]) continue;
    const m = (cuts[k - 1] + cuts[k]) / 2;
    if (test(ax + ux * m, ay + uy * m)) return true;
  }
  return false;
}
