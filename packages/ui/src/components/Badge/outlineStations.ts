import { wrapPositive } from '@weasel-js/geom';
import type { BaseSampler } from './bases/types';

/** How far past a break, in CSS px, an outline is read again for the side leaving it. */
export const BREAK_SIDE = 1e-6;

/**
 * The arc lengths an outline is walked at, sorted in `[0, totalCss)`: `count` evenly spaced, and each
 * break twice, at the break for the side arriving and `BREAK_SIDE` past it for the side leaving, so
 * a walk passes through every corner and takes both of its normals.
 */
export function stationsOf(outline: Pick<BaseSampler, 'totalCss' | 'breaks' | 'stations'>, count: number): number[] {
  const total = outline.totalCss;
  const all = [...(outline.stations ?? [])];
  for (let i = 0; i < count; i++) all.push((i / count) * total);
  for (const b of outline.breaks) all.push(b, wrapPositive(b + BREAK_SIDE, total));
  all.sort((a, b) => a - b);
  const out: number[] = [];
  for (const s of all) if (out.length === 0 || s - out[out.length - 1] > BREAK_SIDE / 4) out.push(s);
  return out;
}

/** `breaks` wrapped into `[0, total)`, sorted, and with repeats dropped. */
export function sortedBreaks(breaks: Iterable<number>, total: number): number[] {
  const out = [...new Set([...breaks].filter(Number.isFinite).map((b) => wrapPositive(b, total)))];
  return out.sort((a, b) => a - b);
}

/** Index of the last of `sorted` at or before `s`, or -1 when `s` lies before the first. */
export function lastAtOrBefore(sorted: readonly number[], s: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] <= s) lo = mid + 1;
    else hi = mid;
  }
  return lo - 1;
}

/**
 * The stretch, as `[from, to]` arc lengths, to take the tangent at `s` across: up to `eps` either way,
 * stopped short of the breaks round `s` so a corner's two sides never mix. At a break it is the side
 * arriving, as `perimeterAt` there is. `breaks` is sorted, in `[0, total)`; the ends may leave that range.
 */
export function tangentSpan(s: number, breaks: readonly number[], total: number, eps: number): [number, number] {
  if (breaks.length === 0) return [s - eps, s + eps];
  const n = breaks.length;
  const k = lastAtOrBefore(breaks, s);
  const prev = k < 0 ? breaks[n - 1] - total : breaks[k];
  const next = k + 1 < n ? breaks[k + 1] : breaks[0] + total;
  if (s - prev < BREAK_SIDE / 2) {
    const before = n > 1 ? (k - 1 >= 0 ? breaks[k - 1] : breaks[(k - 1 + n) % n] - total) : prev - total;
    const back = Math.min(eps, Math.max(0, s - before - BREAK_SIDE));
    return back > 0 ? [s - back, s] : [s, s + Math.min(eps, next - s)];
  }
  return [Math.max(s - eps, prev + BREAK_SIDE / 2), Math.min(s + eps, next)];
}

type Pt = { x: number; y: number };

/**
 * How far in from `p` along the unit inward direction `d` a point may go before it is nearer another
 * part of the closed polygon `poly` than the edge it left: for each edge the ray meets, the point on
 * the ray as far from that edge as from `p`'s own. Two parallel sides so meet midway, and the two
 * sides of a corner at its bisector, so at a corner sharper than square, where the ray leaves the
 * body at once, it is 0. `poly` runs clockwise, as samplers do. Edges `skip` names (by their first vertex's index) are ignored, as `p`'s
 * own should be, and so are edges the ray only grazes. Infinity when it meets nothing.
 */
export function insetLimit(poly: readonly Pt[], p: Pt, d: Pt, skip?: readonly number[]): number {
  let nearest = Infinity;
  for (let j = 0; j < poly.length; j++) {
    if (skip?.includes(j)) continue;
    const a = poly[j];
    const b = poly[(j + 1) % poly.length];
    const ex = b.x - a.x;
    const ey = b.y - a.y;
    // `den` is the ray against the edge's outward normal: only an edge the ray leaves the body through
    // bounds it, which the far side of a corner it starts on is only where that corner is sharper than square.
    const den = d.x * ey - d.y * ex;
    if (den <= 0) continue;
    const wx = a.x - p.x;
    const wy = a.y - p.y;
    const t = (wx * ey - wy * ex) / den;
    const u = (wx * d.y - wy * d.x) / den;
    const len = Math.hypot(ex, ey);
    // An edge starting `BREAK_SIDE` past `p`, the far side of a corner `p` sits on, still counts.
    const slack = (2 * BREAK_SIDE) / len;
    if (t < -BREAK_SIDE || u < -slack || u > 1 + slack) continue;
    const sin = den / len;
    // A ray running along an edge, as one leaving a corner can, grazes it rather than meets it.
    if (sin < 1e-6) continue;
    const held = (Math.max(0, t) * sin) / (1 + sin);
    if (held < nearest) nearest = held;
  }
  return nearest;
}
