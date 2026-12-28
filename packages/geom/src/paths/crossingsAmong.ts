/** Where cubic segments cross one another, as a parameter on each. */
import { cubicAxisExtremaTs, cubicEvalAt, splitCubicAt } from '../curve';
import { clamp01, lerp } from '../scalar';
import { boxPairs } from './boxPairs';
import type { CubicSegment } from './cubicContours';
import type { Point } from './cubicMath';
import { crossingNear, type Meeting } from './cubicMeeting';
import { lineCurveCrossings, straightRun } from './straightCubic';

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
 *  stands in for it. */
const FLAT = 1e-6;
/** How far along its chord a flat piece's controls may sit from its thirds, against the chord: past it, a fraction of the
 *  chord is a poor guess at a parameter. */
const EVEN = 0.1;
const MAX_DEPTH = 40;
const END = 1e-7;
/** How near in parameter two crossings found by position are one. */
const SAME = 1e-6;

/** A piece of a segment: its controls, and the parameters on the whole segment it runs between. What splitting asks
 *  of it is worked out once, since a segment crossing many others is split in the same places for each. */
interface Piece {
  readonly c: C;
  readonly t0: number;
  readonly t1: number;
  readonly box: Box;
  /** How far the piece strays from its chord, infinite where its controls are not {@link EVEN}. */
  flatness?: number;
  halves?: readonly [Piece, Piece];
}

const pieceOf = (c: C, t0: number, t1: number): Piece => ({ c, t0, t1, box: boxOf(c), flatness: undefined, halves: undefined });

/**
 * Every crossing between two of `segs`, and of a curved segment with itself:
 * where one passes from one side of the other to its other side, or ends on it
 * at an angle. Curves that touch, run along each other, or come close without
 * meeting do not cross, and a meeting at an end of both is a shared corner, left
 * out too. A straight segment is met exactly. Two bent ones are split where their
 * control boxes meet, which hold the curves, until the pieces there are flat; a
 * crossing of their chords is then refined on the curves, and kept where they
 * meet to within their coordinates' rounding.
 * Crossings between two bent curves below the relative flatness tolerance may be missed. A pair `skip` names is
 * left out.
 */
export function crossingsAmong(
  segs: readonly CubicSegment[], skip?: (a: number, b: number) => boolean, frame?: Point,
): CubicCrossing[] {
  const whole = segs.map((s) => pieceOf(s.c, 0, 1));
  const runs = segs.map((s) => straightRun(s, frame));
  const boxes = whole.map((p) => p.box);
  const out: CubicCrossing[] = [];
  const pairs = boxPairs(boxes);
  let next = 0;
  segs.forEach((seg, a) => {
    if (!runs[a]) selfCrossings(seg.c, a, out);
    for (; next < pairs.length && pairs[next]![0] === a; next++) {
      const b = pairs[next]![1];
      if (skip?.(a, b)) continue;
      const sb = segs[b]!;
      const runA = runs[a], runB = runs[b];
      const found: Meeting[] = [];
      // A straight segment that doubles back passes one point more than once.
      const add = (ss: readonly number[], ts: readonly number[]) => {
        for (const s of ss) for (const t of ts) found.push({ s, t, ds: SAME, dt: SAME });
      };
      if (runA && runB) {
        const hit = linesCross(runA.a, runA.b, runB.a, runB.b, 0);
        if (hit) add(runA.at(hit[0]), runB.at(hit[1]));
      } else if (runA) {
        for (const [f, t] of lineCurveCrossings(runA, sb.c)) add(runA.at(f), [t]);
      } else if (runB) {
        for (const [f, s] of lineCurveCrossings(runB, seg.c)) add([s], runB.at(f));
      } else {
        split(seg.c, sb.c, whole[a]!, whole[b]!, withinFor(boxes[a]!, boxes[b]!), 0, found);
      }
      keep(found, seg.c, sb.c, a, b, out);
    }
  });
  return out;
}

/** How flat pieces of two segments with boxes `p` and `q` must be, and what rounding leaves of them. */
function withinFor(p: Box, q: Box): Within {
  const far = Math.max(...p.map(Math.abs), ...q.map(Math.abs));
  const point = 8 * Number.EPSILON * far;
  return { tol: Math.max(point, FLAT * Math.max(extentOf(p), extentOf(q))), point, rounding: 4 * point };
}

/** `found`, the crossings of segments `a` and `b`, onto `out` in order, less shared corners and repeats. */
function keep(found: Meeting[], ca: C, cb: C, a: number, b: number, out: CubicCrossing[]): void {
  found.sort((p, q) => p.s - q.s || p.t - q.t);
  const pair: Meeting[] = [];
  for (const m of found) {
    if (sharedEnd(ca, cb, m.s, m.t)) continue;
    if (pair.some((p) => Math.abs(p.s - m.s) < Math.max(p.ds, m.ds) && Math.abs(p.t - m.t) < Math.max(p.dt, m.dt))) continue;
    pair.push(m);
    out.push({ a, b, s: m.s, t: m.t });
  }
}

/**
 * Where curved segment `c`, numbered `i`, crosses itself, as crossings of
 * `i` with `i`, `s` before `t`. Split where it turns in x or y, its pieces
 * are each monotone in both, so no piece crosses itself or the pieces beside
 * it: only pieces further apart are tried.
 */
function selfCrossings(c: C, i: number, out: CubicCrossing[]): void {
  const ts = [...new Set([0, ...cubicAxisExtremaTs(c[0], c[2], c[4], c[6]), ...cubicAxisExtremaTs(c[1], c[3], c[5], c[7]), 1])]
    .sort((p, q) => p - q);
  if (ts.length < 4) return;
  const pieces: Piece[] = ts.slice(1).map((t1, k) => pieceOf(subCubic(c, ts[k]!, t1), ts[k]!, t1));
  const box = boxOf(c);
  const within = withinFor(box, box);
  const found: Meeting[] = [];
  for (let p = 0; p < pieces.length; p++) {
    for (let q = p + 2; q < pieces.length; q++) split(c, c, pieces[p]!, pieces[q]!, within, 0, found);
  }
  // Newton on one curve can fall onto the trivial meeting of a point with itself, which the curve never leaves between.
  const leaves = (s: number, t: number) => {
    const [x, y] = cubicEvalAt(...c, s), [mx, my] = cubicEvalAt(...c, (s + t) / 2);
    return Math.hypot(mx - x, my - y) > within.rounding;
  };
  keep(found.filter(({ s, t }) => t - s > SAME && leaves(s, t)), c, c, i, i, out);
}

/** The part of cubic `c` from `t0` to `t1`. */
function subCubic(c: C, t0: number, t1: number): C {
  const [head] = splitCubicAt(...c, t1);
  return (t0 === 0 ? head : splitCubicAt(...head, t0 / t1)[1]) as C;
}

function sharedEnd(a: C, b: C, s: number, t: number): boolean {
  const i = s < END ? 0 : s > 1 - END ? 6 : undefined;
  const j = t < END ? 0 : t > 1 - END ? 6 : undefined;
  return i !== undefined && j !== undefined && a[i] === b[j] && a[i + 1] === b[j + 1];
}

interface Within {
  /** How far a piece may stray from its chord. */
  tol: number;
  /** The size below which a piece is a point: a few steps of its coordinates. */
  point: number;
  /** How far apart rounding may leave a point both curves pass through. */
  rounding: number;
}

/** The crossings of pieces `pa` of `a` and `pb` of `b`, onto `found`. */
function split(a: C, b: C, pa: Piece, pb: Piece, within: Within, depth: number, found: Meeting[]): void {
  const { tol, point } = within;
  if (!boxesMeet(pa.box, pb.box, tol)) return;
  const flatA = (pa.flatness ??= flatnessOf(pa.c)) <= tol || extentOf(pa.box) <= point;
  const flatB = (pb.flatness ??= flatnessOf(pb.c)) <= tol || extentOf(pb.box) <= point;
  if ((flatA && flatB) || depth >= MAX_DEPTH) {
    // A chord cuts inside its curve, so one that ends on the other curve may stop short of its chord.
    const hit = linesCross([pa.c[0], pa.c[1]], [pa.c[6], pa.c[7]], [pb.c[0], pb.c[1]], [pb.c[6], pb.c[7]], 2 * tol);
    if (hit === null) return;
    const at = crossingNear(a, b, [lerp(pa.t0, pa.t1, hit[0]), lerp(pb.t0, pb.t1, hit[1])], within.rounding);
    if (at) found.push(at);
    return;
  }
  const as = flatA ? [pa] : halvesOf(pa), bs = flatB ? [pb] : halvesOf(pb);
  for (const x of as) for (const y of bs) split(a, b, x, y, within, depth + 1, found);
}

function halvesOf(p: Piece): readonly [Piece, Piece] {
  if (p.halves) return p.halves;
  const { c, t0, t1 } = p;
  const [l, r] = splitCubicAt(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7], 0.5);
  const mid = (t0 + t1) / 2;
  return p.halves = [pieceOf(l as C, t0, mid), pieceOf(r as C, mid, t1)];
}

/** The farthest either inner control of `c` lies from its chord, or from its start when the chord has no length;
 *  infinite when they sit too unevenly along it. */
function flatnessOf(c: C): number {
  const dx = c[6] - c[0], dy = c[7] - c[1];
  const len = Math.hypot(dx, dy);
  const off = (x: number, y: number, third: number) => {
    if (len === 0) return Math.hypot(x - c[0], y - c[1]);
    const run = (x - c[0]) * (dx / len) + (y - c[1]) * (dy / len);
    const across = (x - c[0]) * (dy / len) - (y - c[1]) * (dx / len);
    return Math.abs(run - third * len) > EVEN * len ? Infinity : Math.abs(across);
  };
  return Math.max(off(c[2], c[3], 1 / 3), off(c[4], c[5], 2 / 3));
}

/** The box of a cubic's control points, which holds the curve. */
function boxOf(c: C): Box {
  return [Math.min(c[0], c[2], c[4], c[6]), Math.min(c[1], c[3], c[5], c[7]),
    Math.max(c[0], c[2], c[4], c[6]), Math.max(c[1], c[3], c[5], c[7])];
}

const extentOf = (b: Box) => Math.max(b[2] - b[0], b[3] - b[1]);

const boxesMeet = (p: Box, q: Box, pad: number) =>
  p[0] <= q[2] + pad && q[0] <= p[2] + pad && p[1] <= q[3] + pad && q[1] <= p[3] + pad;

/** Where the line from `a` to `b` crosses the one from `c` to `d`, as fractions along each, or null. Lines that would
 *  cross once either moved `slack` sideways, up to a length of its own past its end, cross at that end. */
function linesCross(a: Pt, b: Pt, c: Pt, d: Pt, slack: number): Pt | null {
  const rx = b[0] - a[0], ry = b[1] - a[1];
  const sx = d[0] - c[0], sy = d[1] - c[1];
  const den = rx * sy - ry * sx;
  if (den === 0) return null;
  const u = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / den;
  const w = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / den;
  // Moving one line sideways by `slack` slides the crossing along the other by that over the sine of their angle.
  const pastU = slack === 0 ? 0 : Math.min(1, slack * Math.hypot(sx, sy) / Math.abs(den));
  const pastW = slack === 0 ? 0 : Math.min(1, slack * Math.hypot(rx, ry) / Math.abs(den));
  return u >= -pastU && u <= 1 + pastU && w >= -pastW && w <= 1 + pastW ? [clamp01(u), clamp01(w)] : null;
}
