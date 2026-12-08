/** Where cubic segments cross one another, as a parameter on each. */
import { cubicAxisExtremaTs, cubicEvalAt, splitCubicAt } from '../curve';
import { lerp } from '../scalar';
import { boxPairs } from './boxPairs';
import type { CubicSegment } from './cubicContours';

type Pt = [number, number];
type C = CubicSegment['c'];
type Box = [number, number, number, number];

/** One crossing of segments `a` and `b`, at parameter `s` on `a` and `t` on `b`. */
export interface CubicCrossing {
  a: number;
  b: number;
  s: number;
  t: number;
}

/** How far a piece's controls may stray from its chord, against the larger segment of a pair, before the chord
 *  stands in for it; and how near the curves must come at a crossing found on chords to keep it. */
const FLAT = 1e-6;
const MAX_DEPTH = 40;
const END = 1e-7;

/** A piece of a segment: its controls, and the parameters on the whole segment it runs between. */
interface Piece {
  c: C;
  t0: number;
  t1: number;
}

/**
 * Every crossing between two of `segs`, a segment with itself left out. A
 * meeting at an end of both is a shared corner, not a crossing, and is left
 * out too. Each pair is split where its control boxes meet, which hold the
 * curves, until the pieces there are flat; a crossing of their chords is then
 * refined on the curves and kept only where the curves themselves meet.
 */
export function crossingsAmong(segs: readonly CubicSegment[]): CubicCrossing[] {
  const boxes = segs.map((s) => boxOf(s.c));
  const out: CubicCrossing[] = [];
  for (const [a, b] of boxPairs(boxes)) {
    const sa = segs[a]!, sb = segs[b]!;
    const tol = FLAT * Math.max(extentOf(boxes[a]!), extentOf(boxes[b]!));
    // The curves' rounding at their distance from the origin, which a small pair far out cannot meet more nearly than.
    const ulps = 1e-12 * Math.max(...boxes[a]!.map(Math.abs), ...boxes[b]!.map(Math.abs));
    const found: Pt[] = sa.line !== sb.line
      ? sa.line ? lineCurveCrossings(sa.c, sb.c) : lineCurveCrossings(sb.c, sa.c).map(([t, s]) => [s, t])
      : [];
    if (sa.line === sb.line) {
      split(sa, sb, { c: sa.c, t0: 0, t1: 1 }, { c: sb.c, t0: 0, t1: 1 }, { tol, reach: 4 * tol + ulps }, 0, found);
    }
    found.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    const pair: Pt[] = [];
    for (const [s, t] of found) {
      if (sharedEnd(sa.c, sb.c, s, t)) continue;
      if (pair.some(([u, v]) => Math.abs(u - s) < 1e-6 && Math.abs(v - t) < 1e-6)) continue;
      pair.push([s, t]);
      out.push({ a, b, s, t });
    }
  }
  return out;
}

function sharedEnd(a: C, b: C, s: number, t: number): boolean {
  const i = s < END ? 0 : s > 1 - END ? 6 : undefined;
  const j = t < END ? 0 : t > 1 - END ? 6 : undefined;
  return i !== undefined && j !== undefined && a[i] === b[j] && a[i + 1] === b[j + 1];
}

/** Each transverse root of the cubic's signed distance to the line, on a monotone interval. */
function lineCurveCrossings(line: C, c: C): Pt[] {
  const dx = line[6] - line[0], dy = line[7] - line[1];
  const length = Math.hypot(dx, dy);
  if (!(length > 0)) return [];
  const ux = dx / length, uy = dy / length;
  const off = (x: number, y: number) => ux * (y - line[1]) - uy * (x - line[0]);
  const ds: [number, number, number, number] = [off(c[0], c[1]), off(c[2], c[3]), off(c[4], c[5]), off(c[6], c[7])];
  const bounds = [...new Set([0, ...cubicAxisExtremaTs(...ds), 1])].sort((a, b) => a - b);
  const distance = (t: number) => cubicEvalAt(ds[0], 0, ds[1], 0, ds[2], 0, ds[3], 0, t)[0];
  const roots: number[] = [];
  for (let i = 1; i < bounds.length; i++) {
    let lo = bounds[i - 1], hi = bounds[i];
    const before = distance(lo), after = distance(hi);
    if (before === 0 && after === 0) continue;
    if (before === 0) { roots.push(lo); continue; }
    if (after === 0) { roots.push(hi); continue; }
    if (Math.sign(before) === Math.sign(after)) continue;
    for (let step = 0; step < 52; step++) {
      const mid = (lo + hi) / 2;
      if (Math.sign(distance(mid)) === Math.sign(before)) lo = mid;
      else hi = mid;
    }
    roots.push((lo + hi) / 2);
  }
  const found: Pt[] = [];
  for (const t of roots) {
    const [x, y] = cubicEvalAt(...c, t);
    const s = ((x - line[0]) * ux + (y - line[1]) * uy) / length;
    if (s >= 0 && s <= 1) found.push([s, t]);
  }
  return found;
}

/** How flat a piece must be, and how near the curves must come at a crossing kept. */
interface Within {
  tol: number;
  reach: number;
}

/** The crossings of pieces `pa` of `sa` and `pb` of `sb`, onto `found`. */
function split(sa: CubicSegment, sb: CubicSegment, pa: Piece, pb: Piece, within: Within, depth: number, found: Pt[]): void {
  const { tol } = within;
  if (!boxesMeet(boxOf(pa.c), boxOf(pb.c), tol)) return;
  const flatA = sa.line || flatnessOf(pa.c) <= tol;
  const flatB = sb.line || flatnessOf(pb.c) <= tol;
  if ((flatA && flatB) || depth >= MAX_DEPTH) {
    const hit = linesCross([pa.c[0], pa.c[1]], [pa.c[6], pa.c[7]], [pb.c[0], pb.c[1]], [pb.c[6], pb.c[7]]);
    if (hit === null) return;
    const guess: Pt = [lerp(pa.t0, pa.t1, hit[0]), lerp(pb.t0, pb.t1, hit[1])];
    const at = sa.line && sb.line ? guess : refine(sa.c, sb.c, guess, within.reach);
    if (at) found.push(at);
    return;
  }
  const as = flatA ? [pa] : halves(pa);
  const bs = flatB ? [pb] : halves(pb);
  for (const x of as) for (const y of bs) split(sa, sb, x, y, within, depth + 1, found);
}

function halves({ c, t0, t1 }: Piece): [Piece, Piece] {
  const [l, r] = splitCubicAt(...c, 0.5);
  const mid = (t0 + t1) / 2;
  return [{ c: l as C, t0, t1: mid }, { c: r as C, t0: mid, t1 }];
}

/** The farthest either inner control of `c` lies from its chord, or from its start when the chord has no length. */
function flatnessOf(c: C): number {
  const dx = c[6] - c[0], dy = c[7] - c[1];
  const len = Math.hypot(dx, dy);
  const off = (x: number, y: number) => {
    if (len === 0) return Math.hypot(x - c[0], y - c[1]);
    const run = (x - c[0]) * (dx / len) + (y - c[1]) * (dy / len);
    const across = (x - c[0]) * (dy / len) - (y - c[1]) * (dx / len);
    return Math.hypot(across, run - Math.max(0, Math.min(run, len)));
  };
  return Math.max(off(c[2], c[3]), off(c[4], c[5]));
}

/** The box of a cubic's control points, which holds the curve. */
function boxOf(c: C): Box {
  return [Math.min(c[0], c[2], c[4], c[6]), Math.min(c[1], c[3], c[5], c[7]),
    Math.max(c[0], c[2], c[4], c[6]), Math.max(c[1], c[3], c[5], c[7])];
}

const extentOf = (b: Box) => Math.max(b[2] - b[0], b[3] - b[1]);

const boxesMeet = (p: Box, q: Box, pad: number) =>
  p[0] <= q[2] + pad && q[0] <= p[2] + pad && p[1] <= q[3] + pad && q[1] <= p[3] + pad;

function linesCross(a: Pt, b: Pt, c: Pt, d: Pt): Pt | null {
  const rx = b[0] - a[0],
    ry = b[1] - a[1],
    sx = d[0] - c[0],
    sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (den === 0) return null;
  const u = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
  const w = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  return u >= 0 && u <= 1 && w >= 0 && w <= 1 ? [u, w] : null;
}

/** The crossing near `guess` found on the curves themselves by Newton's
 *  method, the nearer of it and `guess` when it does not converge, or null
 *  when neither has the curves within `reach` of each other. */
function refine(a: C, b: C, guess: Pt, reach: number): Pt | null {
  const gap = (s: number, t: number) => {
    const p = cubicEvalAt(...a, s),
      q = cubicEvalAt(...b, t);
    return [p[0] - q[0], p[1] - q[1]] as Pt;
  };
  let [s, t] = guess;
  let f = gap(s, t);
  const start = Math.hypot(...f);
  for (let k = 0; k < 8 && Math.hypot(...f) > 1e-13; k++) {
    const da = derivative(a, s),
      db = derivative(b, t);
    const det = -da[0] * db[1] + db[0] * da[1];
    if (Math.abs(det) < 1e-18) break;
    s = Math.min(1, Math.max(0, s - (-db[1] * f[0] + db[0] * f[1]) / det));
    t = Math.min(1, Math.max(0, t - (-da[1] * f[0] + da[0] * f[1]) / det));
    f = gap(s, t);
  }
  const end = Math.hypot(...f);
  const best = Math.min(end, start);
  if (!(best <= reach)) return null;
  return end <= start ? [s, t] : guess;
}

function derivative(c: C, t: number): Pt {
  const u = 1 - t;
  const a = 3 * u * u,
    b = 6 * u * t,
    e = 3 * t * t;
  return [
    a * (c[2] - c[0]) + b * (c[4] - c[2]) + e * (c[6] - c[4]),
    a * (c[3] - c[1]) + b * (c[5] - c[3]) + e * (c[7] - c[5]),
  ];
}
