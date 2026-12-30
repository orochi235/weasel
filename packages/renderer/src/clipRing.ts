import type { WindowMap } from './batchHull';

function ringCross(p: readonly number[], i: number, j: number, k: number): number {
  return (p[j] - p[i]) * (p[k + 1] - p[j + 1]) - (p[j + 1] - p[i + 1]) * (p[k] - p[j]);
}

/** Remove exact straight-through corners and retraces in place before snapping can bend them. */
export function reduceRing(points: number[]): void {
  let end = 0;
  for (let i = 0; i < points.length; i += 2) {
    const x = points[i], y = points[i + 1];
    while (end >= 4) {
      const ax = points[end - 2] - points[end - 4], ay = points[end - 1] - points[end - 3];
      if (ax * (y - points[end - 1]) !== ay * (x - points[end - 2])) break;
      end -= 2;
    }
    if (end >= 2 && points[end - 2] === x && points[end - 1] === y) continue;
    points[end++] = x;
    points[end++] = y;
  }

  let start = 0;
  while (end - start >= 6) {
    if (ringCross(points, end - 4, end - 2, start) === 0) end -= 2;
    else if (ringCross(points, end - 2, start, start + 2) === 0) start += 2;
    else break;
  }
  if (start !== 0) points.copyWithin(0, start, end);
  points.length = end - start;
}

export function clipToViewport(points: number[], map: WindowMap): number[] {
  const left = map.midX - map.halfWidth, right = map.midX + map.halfWidth;
  const bottom = map.midY - map.halfHeight, top = map.midY + map.halfHeight;
  return clipAt(clipAt(clipAt(clipAt(points, 0, left, true), 0, right, false), 1, bottom, true), 1, top, false);
}

function clipAt(points: number[], axis: 0 | 1, edge: number, above: boolean): number[] {
  const inside = (value: number) => above ? value >= edge : value <= edge;
  if (!points.some((value, i) => i % 2 === axis && !inside(value))) return points;
  const out: number[] = [];
  const other = 1 - axis;
  let prior = points.length - 2;
  for (let i = 0; i < points.length; i += 2) {
    const a = points[prior + axis], b = points[i + axis];
    if (inside(a) !== inside(b)) {
      const lo = a < b ? prior : i, hi = a < b ? i : prior;
      const from = points[lo + axis], to = points[hi + axis];
      const t = (edge - from) / (to - from);
      const along = (1 - t) * points[lo + other] + t * points[hi + other];
      if (axis === 0) out.push(edge, along);
      else out.push(along, edge);
    }
    if (inside(b)) out.push(points[i], points[i + 1]);
    prior = i;
  }
  return out;
}
