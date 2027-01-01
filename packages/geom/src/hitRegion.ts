/**
 * A query region for the region-vs-path hit tests in `pathHitTest.ts`: a rect
 * or a closed polygon, its boundary counted in. A segment meets a region when
 * they share any point, enters it when some stretch of it lies in the open
 * interior, and leaves it when some stretch lies outside the region and its
 * boundary.
 */
import type { Rect } from './box';
import type { Point } from './paths/cubicMath';
import { pointOnSegment, polygonContainsPoint, segmentsCross } from './polyline';

/** A closed region: its boundary rings, interleaved, the closing edge implicit. */
export interface HitRegion {
  readonly boundaries: readonly (readonly number[])[];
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
    boundaries: [[minX, minY, maxX, minY, maxX, maxY, minX, maxY]],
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
    boundaries: [ring], minX, minY, maxX, maxY,
    covers: (x, y) => polygonContainsPoint(ring, x, y) || onRing(ring, x, y),
    inside: (x, y) => polygonContainsPoint(ring, x, y) && !onRing(ring, x, y),
    interiorPoint: () => ringInteriorPoint([ring], (x, y) => polygonContainsPoint(ring, x, y) && !onRing(ring, x, y)),
  };
}

/** Resolved closed boundaries, with interior determined by parity. */
export function compoundRegion(boundaries: readonly (readonly number[])[]): HitRegion {
  const onBoundary = (x: number, y: number): boolean => boundaries.some((ring) => onRing(ring, x, y));
  const parity = (x: number, y: number): boolean => {
    let filled = false;
    for (const ring of boundaries) if (polygonContainsPoint(ring, x, y)) filled = !filled;
    return filled;
  };
  return {
    boundaries,
    minX: -Infinity, minY: -Infinity, maxX: Infinity, maxY: Infinity,
    covers: (x, y) => parity(x, y) || onBoundary(x, y),
    inside: (x, y) => parity(x, y) && !onBoundary(x, y),
    interiorPoint: () => ringInteriorPoint(boundaries, (x, y) => parity(x, y) && !onBoundary(x, y)),
  };
}

/** Whether (x, y) lies on an edge of the ring, its closing edge included. */
function onRing(ring: readonly number[], x: number, y: number): boolean {
  const n = ring.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n;
    if (pointOnSegment(x, y, ring[i], ring[i + 1], ring[j], ring[j + 1])) return true;
  }
  return false;
}

type RisingEdge = readonly [x: number, y: number, dx: number, dy: number, high: number];

const crossingX = ([x, ay, dx, dy]: RisingEdge, y: number): number => x + dx * (y - ay) / dy;

function sameLine([ax, ay, dx, dy]: RisingEdge, [bx, by, ux, uy]: RisingEdge): boolean {
  return dx * uy === dy * ux && (bx - ax) * dy === (by - ay) * dx;
}

/** Search between vertex heights, where the set of crossing edges is constant. */
function ringInteriorPoint(rings: readonly (readonly number[])[], inside: (x: number, y: number) => boolean): Point | null {
  const heights = new Set<number>();
  const edges: RisingEdge[] = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i += 2) {
      const j = (i + 2) % ring.length;
      const ax = ring[i], ay = ring[i + 1], bx = ring[j], by = ring[j + 1];
      heights.add(ay);
      if (ay < by) edges.push([ax, ay, bx - ax, by - ay, by]);
      if (by < ay) edges.push([bx, by, ax - bx, ay - by, ay]);
    }
  }
  const ys = [...heights].sort((a, b) => a - b);
  edges.sort((a, b) => a[1] - b[1]);
  const active = new Set<RisingEdge>();
  let next = 0;
  for (let i = 1; i < ys.length; i++) {
    const low = ys[i - 1], high = ys[i];
    const band: RisingEdge[] = [];
    while (next < edges.length && edges[next][1] < high) active.add(edges[next++]);
    for (const edge of active) {
      if (edge[4] <= low) active.delete(edge);
      else band.push(edge);
    }
    const mid = low + (high - low) / 2;
    const middle = interiorAtHeight(band, mid, inside);
    if (middle) return middle;
    band.sort((a, b) => crossingX(a, mid) - crossingX(b, mid));
    if (band.every((edge, j) => band[j ^ 1] !== undefined && sameLine(edge, band[j ^ 1]))) continue;
    // A non-retraced edge can coincide with each other edge at most once in this band.
    for (let j = 0; j < band.length; j++) {
      const point = interiorAtHeight(band, low + (high - low) * (j + 1) / (band.length + 1), inside);
      if (point) return point;
    }
  }
  return null;
}

function interiorAtHeight(
  edges: readonly RisingEdge[], y: number, inside: (x: number, y: number) => boolean,
): Point | null {
  const xs = edges.map((edge) => crossingX(edge, y));
  xs.sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i += 2) {
    const x = xs[i] + (xs[i + 1] - xs[i]) / 2;
    if (xs[i] < x && x < xs[i + 1] && inside(x, y)) return { x, y };
  }
  return null;
}

/** Whether the segment shares a point with the region, boundary included. */
export function segmentMeets(q: HitRegion, ax: number, ay: number, bx: number, by: number): boolean {
  if (Math.max(ax, bx) < q.minX || Math.min(ax, bx) > q.maxX || Math.max(ay, by) < q.minY || Math.min(ay, by) > q.maxY) {
    return false;
  }
  if (q.covers(ax, ay) || q.covers(bx, by)) return true;
  for (const r of q.boundaries) {
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length;
      if (pointOnSegment(r[i], r[i + 1], ax, ay, bx, by)) return true;
      if (segmentsCross(ax, ay, bx, by, r[i], r[i + 1], r[j], r[j + 1])) return true;
    }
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
  const spans: [number, number][] = [];
  const along = (x: number, y: number): number => ((x - ax) * ux + (y - ay) * uy) / len2;
  for (const r of q.boundaries) {
    const n = r.length;
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n;
      const cx = r[i], cy = r[i + 1], vx = r[j] - cx, vy = r[j + 1] - cy;
      const den = ux * vy - uy * vx;
      const wx = cx - ax, wy = cy - ay;
      if (den !== 0) {
        const t = (wx * vy - wy * vx) / den, s = (wx * uy - wy * ux) / den;
        if (t > 0 && t < 1 && s >= 0 && s <= 1) cuts.push(t);
      } else if (wx * uy - wy * ux === 0) {
        const a = along(cx, cy), b = along(r[j], r[j + 1]);
        const low = Math.max(0, Math.min(a, b)), high = Math.min(1, Math.max(a, b));
        if (low < high) {
          spans.push([low, high]);
          cuts.push(low, high);
        }
      }
    }
  }
  cuts.sort((a, b) => a - b);
  spans.sort((a, b) => a[0] - b[0]);
  let span = 0, coveredUntil = 0;
  for (let k = 1; k < cuts.length; k++) {
    if (cuts[k] === cuts[k - 1]) continue;
    const low = cuts[k - 1], high = cuts[k];
    while (span < spans.length && spans[span][0] <= low) {
      coveredUntil = Math.max(coveredUntil, spans[span++][1]);
    }
    if (high <= coveredUntil) continue;
    const m = (low + high) / 2;
    if (test(ax + ux * m, ay + uy * m)) return true;
  }
  return false;
}
