/** Which side of a piece of {@link mergeRegion}'s outline the fill lies on, by winding against the exact curves. */
import { signChanges, sideCoeffs, type Seg } from '../booleans/contourSegments';
import { cubicEvalAt } from '../curve';
import { lerp } from '../scalar';
import type { CubicSegment } from './cubicContours';

/** A side probe starts this fraction of the tolerance out, about the distance ends are joined at. */
const SIDE_PROBE = 1024;
/** How many times a side probe that finds both sides alike is halved before the piece counts as having no edge:
 *  alike may only mean the probe reached past a boundary nearer than it. */
const SIDE_HALVINGS = 20;

/** How many times the outline winds around a point. */
export type Winding = (x: number, y: number) => number;

const RAY = { x: 1, y: 0 };

/**
 * {@link Winding} for `segs`, a ray cast in +x against the exact curves, reading only the segments in the point's
 * band of height: they are filed in bands, as many as keeps the filing within a few times the segment count. A point
 * exactly level with an end counts as above it, on a line and a curve alike.
 */
export function windingOf(segs: readonly CubicSegment[]): Winding {
  const n = segs.length;
  if (n === 0) return () => 0;
  // Per segment: its least and greatest height, and its least and greatest x.
  const box = new Float64Array(n * 4);
  let lo = Infinity, hi = -Infinity;
  segs.forEach(({ c, line }, k) => {
    const ys = line ? [c[1], c[7]] : [c[1], c[3], c[5], c[7]];
    const y0 = Math.min(...ys), y1 = Math.max(...ys);
    const xs = line ? [c[0], c[6]] : [c[0], c[2], c[4], c[6]];
    box[4 * k] = y0;
    box[4 * k + 1] = y1;
    box[4 * k + 2] = Math.min(...xs);
    box[4 * k + 3] = Math.max(...xs);
    lo = Math.min(lo, y0);
    hi = Math.max(hi, y1);
  });
  if (!(hi > lo)) return () => 0;
  const curves = segs.map(({ c, line }): Seg | null => (line ? null
    : [{ x: c[0], y: c[1] }, { x: c[2], y: c[3] }, { x: c[4], y: c[5] }, { x: c[6], y: c[7] }]));
  let count = n;
  const bandAt = (y: number) => Math.min(count - 1, Math.floor(((y - lo) / (hi - lo)) * count));
  const filed = () => {
    let total = 0;
    for (let k = 0; k < n; k++) total += bandAt(box[4 * k + 1]!) - bandAt(box[4 * k]!) + 1;
    return total;
  };
  while (count > 1 && filed() > 8 * n) count = Math.max(1, count >> 1);
  const bands: number[][] = Array.from({ length: count }, () => []);
  for (let k = 0; k < n; k++) for (let b = bandAt(box[4 * k]!); b <= bandAt(box[4 * k + 1]!); b++) bands[b]!.push(k);
  return (x, y) => {
    if (!(y >= lo && y <= hi)) return 0;
    let w = 0;
    for (const k of bands[bandAt(y)]!) {
      if (y < box[4 * k]! || y > box[4 * k + 1]! || box[4 * k + 3]! <= x) continue;
      const c = segs[k]!.c;
      const above = c[7] >= y;
      // Wholly right of the point, a segment crosses the ray once more upward than downward, or the reverse, as its
      // ends lie either side, however it winds between them.
      if (box[4 * k + 2]! > x) {
        if (c[1] >= y !== above) w += above ? 1 : -1;
        continue;
      }
      const curve = curves[k];
      if (curve) {
        for (const change of signChanges(sideCoeffs(curve, { x, y }, RAY), true)) {
          if (cubicEvalAt(...c, change.t)[0] > x) w += change.after > 0 ? 1 : -1;
        }
        continue;
      }
      if (c[1] >= y === above || !(lerp(c[0], c[6], (y - c[1]) / (c[7] - c[1])) > x)) continue;
      w += above ? 1 : -1;
    }
    return w;
  };
}

/** Whether the fill lies left of `seg`'s travel (`true`) or right of it, or `null` when it lies on both sides or
 *  neither however near it is probed. Judged at parameter `t`, from the exact curve. */
export function filledSide(seg: CubicSegment, t: number, winding: Winding, tol: number): boolean | null {
  const c = seg.c;
  const [x, y] = cubicEvalAt(...c, t);
  const u = 1 - t;
  let dx = u * u * (c[2] - c[0]) + 2 * u * t * (c[4] - c[2]) + t * t * (c[6] - c[4]);
  let dy = u * u * (c[3] - c[1]) + 2 * u * t * (c[5] - c[3]) + t * t * (c[7] - c[5]);
  if (Math.hypot(dx, dy) === 0) [dx, dy] = [c[6] - c[0], c[7] - c[1]];
  const len = Math.hypot(dx, dy);
  if (len === 0) return null;
  for (let k = 0, probe = tol / SIDE_PROBE; k <= SIDE_HALVINGS; k++, probe /= 2) {
    const nx = (dy / len) * probe,
      ny = (-dx / len) * probe;
    const left = winding(x + nx, y + ny) !== 0,
      right = winding(x - nx, y - ny) !== 0;
    if (left !== right) return left;
  }
  return null;
}
