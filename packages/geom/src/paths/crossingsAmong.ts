/** Where cubic segments cross one another, as a parameter on each. */
import { cubicEvalAt, splitCubicAt } from '../curve';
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
    const found: Pt[] = [];
    split(sa, sb, { c: sa.c, t0: 0, t1: 1 }, { c: sb.c, t0: 0, t1: 1 }, { tol, reach: 4 * tol + ulps }, 0, found);
    found.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    for (const [s, t] of found) {
      if (atEnd(s) && atEnd(t)) continue;
      if (out.some((x) => x.a === a && x.b === b && Math.abs(x.s - s) < 1e-6 && Math.abs(x.t - t) < 1e-6)) continue;
      out.push({ a, b, s, t });
    }
  }
  return out;
}

const atEnd = (t: number) => t < END || t > 1 - END;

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
  const off = (x: number, y: number) =>
    len > 0 ? Math.abs((x - c[0]) * dy - (y - c[1]) * dx) / len : Math.hypot(x - c[0], y - c[1]);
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
  if (Math.abs(den) < 1e-18) return null;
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
  const best = end <= start ? end : start;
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
