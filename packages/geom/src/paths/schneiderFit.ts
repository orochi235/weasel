import { PathBuilder } from './builder';
import { cubicPointAt, type Point } from './cubicMath';
import type { PolygonPath } from '../path';
import { distance } from '../points2';

/**
 * Schneider (1990, Graphics Gems I) adaptive cubic-Bezier fitter.
 * Given a sequence of sample points, returns a `PolygonPath` whose `C`
 * segments approximate the samples within `errorTolerance` world units.
 *
 * Output shape: an initial `M` to the first sample, followed by N
 * `C` cubic segments. Two samples give a single straight cubic; longer
 * input, collinear or not, is fitted like any other, so a straight trace
 * that doubles back can take several. For empty input, returns an empty
 * polygon path. Far
 * from 0 the result is measured from an origin, as `PathBuilder`
 * picks one.
 */
export function schneiderFit(
  samples: ReadonlyArray<Point>,
  errorTolerance: number,
): PolygonPath {
  if (samples.length === 0) {
    return {
      kind: 'polygon',
      commands: new Uint8Array(),
      coords: new Float32Array(),
      fillRule: 'nonzero',
    };
  }

  const b = new PathBuilder();
  b.moveTo(samples[0].x, samples[0].y);

  if (samples.length === 1) {
    return b.build();
  }

  if (samples.length === 2) {
    emitStraightCubic(b, samples[0], samples[1]);
    return b.build();
  }

  const n = samples.length;
  fitRecursive(samples, errorTolerance, b, leaving(samples, 0, 1), leaving(samples, n - 1, -1));
  return b.build();
}

function fitRecursive(
  samples: ReadonlyArray<Point>,
  errorTolerance: number,
  b: PathBuilder,
  tStart: Point,
  tEnd: Point,
): void {
  const fit = fitWithTangents(samples, tStart, tEnd, 4);
  const { worstIndex, worstError } = measureError(samples, fit);
  if (samples.length === 2 || worstError <= errorTolerance * errorTolerance) {
    b.curveTo(fit.cp1.x, fit.cp1.y, fit.cp2.x, fit.cp2.y, fit.end.x, fit.end.y);
    return;
  }
  // Split. Both halves include the split sample so endpoints meet, and share
  // the tangent through it so the joint stays smooth.
  const center = centerTangent(samples, worstIndex);
  fitRecursive(samples.slice(0, worstIndex + 1), errorTolerance, b, tStart, neg(center));
  fitRecursive(samples.slice(worstIndex), errorTolerance, b, center, tEnd);
}

/** The unit direction from sample `i` toward the first sample past it, stepping
 *  by `step`, that sits somewhere else; zero when none does. */
function leaving(samples: ReadonlyArray<Point>, i: number, step: 1 | -1): Point {
  for (let k = i + step; k >= 0 && k < samples.length; k += step) {
    const d = unit(sub(samples[k], samples[i]));
    if (d.x !== 0 || d.y !== 0) return d;
  }
  return { x: 0, y: 0 };
}

/** The tangent through interior sample `w`: along its two neighbors' chord. */
function centerTangent(samples: ReadonlyArray<Point>, w: number): Point {
  const c = unit(sub(samples[w + 1], samples[w - 1]));
  if (c.x !== 0 || c.y !== 0) return c;
  const f = leaving(samples, w, 1);
  return f.x !== 0 || f.y !== 0 ? f : neg(leaving(samples, w, -1));
}

const neg = (v: Point): Point => ({ x: -v.x, y: -v.y });

function measureError(
  samples: ReadonlyArray<Point>,
  fit: CubicFit,
): { worstIndex: number; worstError: number } {
  let worstIndex = 1;
  let worstError = 0;
  const a = samples[0];
  for (let i = 1; i < samples.length - 1; i++) {
    const q = cubicPointAt(a, fit.cp1, fit.cp2, fit.end, fit.ts[i]);
    const dx = samples[i].x - q.x;
    const dy = samples[i].y - q.y;
    const sq = dx * dx + dy * dy;
    if (sq > worstError) {
      worstError = sq;
      worstIndex = i;
    }
  }
  return { worstIndex, worstError };
}

interface CubicFit {
  cp1: Point;
  cp2: Point;
  end: Point;
  /** The curve parameter each sample was fitted at: where its error is measured. */
  ts: ReadonlyArray<number>;
}

/**
 * The single cubic from the first sample to the last that best fits the
 * samples between, with its control points held to the given unit tangents:
 * `tStart` leaving the first sample, `tEnd` leaving the last one backward.
 * Only the two handle lengths are solved for; a zero tangent holds its
 * control on its end.
 *
 * `params` is the curve parameter each sample starts at, chord length when
 * omitted; `passes` is how many times those are refined and the lengths
 * solved again. Throws a `RangeError` for no samples, a `params` that does
 * not hold one value per sample, or a `passes` that is not a whole number of
 * at least 0.
 */
export function fitCubicWithTangents(
  samples: ReadonlyArray<Point>,
  tStart: Point,
  tEnd: Point,
  opts: { params?: ReadonlyArray<number>; passes?: number } = {},
): { cp1: Point; cp2: Point } {
  const { cp1, cp2 } = fitCubicAtParameters(samples, tStart, tEnd, opts);
  return { cp1, cp2 };
}

export function fitCubicAtParameters(
  samples: readonly Point[],
  tStart: Point,
  tEnd: Point,
  opts: { params?: readonly number[]; passes?: number },
): CubicFit {
  if (samples.length === 0) throw new RangeError('fitCubicWithTangents: no samples to fit');
  if (opts.params && opts.params.length !== samples.length) {
    throw new RangeError(`fitCubicWithTangents: params holds ${opts.params.length} values for ${samples.length} samples`);
  }
  const passes = opts.passes ?? 4;
  if (!(Number.isInteger(passes) && passes >= 0)) {
    throw new RangeError(`fitCubicWithTangents: passes must be a whole number of at least 0, not ${passes}`);
  }
  return fitWithTangents(samples, tStart, tEnd, passes, opts.params);
}

function fitWithTangents(
  samples: ReadonlyArray<Point>,
  tStart: Point,
  tEnd: Point,
  passes: number,
  params?: ReadonlyArray<number>,
): CubicFit {
  const n = samples.length;
  const a = samples[0];
  const e = samples[n - 1];
  const ts = params ? [...params] : chordLengthParam(samples);
  if (ts === null) return { cp1: { ...a }, cp2: { ...e }, end: e, ts: samples.map(() => 0) };

  let fit = solveLS(samples, ts, a, e, tStart, tEnd);
  for (let pass = 0; pass < passes; pass++) {
    reparameterize(samples, ts, a, e, fit);
    fit = solveLS(samples, ts, a, e, tStart, tEnd);
  }
  return fit;
}

function chordLengthParam(samples: ReadonlyArray<Point>): number[] | null {
  const n = samples.length;
  const ts = new Array<number>(n);
  ts[0] = 0;
  let total = 0;
  for (let i = 1; i < n; i++) {
    total += distance(samples[i - 1], samples[i]);
    ts[i] = total;
  }
  if (total === 0) return null;
  for (let i = 0; i < n; i++) ts[i] /= total;
  return ts;
}

function solveLS(
  samples: ReadonlyArray<Point>,
  ts: ReadonlyArray<number>,
  a: Point,
  e: Point,
  tStart: Point,
  tEnd: Point,
): CubicFit {
  const n = samples.length;
  let c11 = 0, c12 = 0, c22 = 0, x1 = 0, x2 = 0;
  for (let i = 0; i < n; i++) {
    const t = ts[i];
    const u = 1 - t;
    const b0 = u * u * u;
    const b1 = 3 * u * u * t;
    const b2 = 3 * u * t * t;
    const b3 = t * t * t;
    const A1x = b1 * tStart.x;
    const A1y = b1 * tStart.y;
    const A2x = b2 * tEnd.x;
    const A2y = b2 * tEnd.y;
    c11 += A1x * A1x + A1y * A1y;
    c12 += A1x * A2x + A1y * A2y;
    c22 += A2x * A2x + A2y * A2y;
    const targetX = samples[i].x - (b0 + b1) * a.x - (b2 + b3) * e.x;
    const targetY = samples[i].y - (b0 + b1) * a.y - (b2 + b3) * e.y;
    x1 += A1x * targetX + A1y * targetY;
    x2 += A2x * targetX + A2y * targetY;
  }
  const det = c11 * c22 - c12 * c12;
  const chord = distance(a, e);
  let alpha1: number;
  let alpha2: number;
  const trace = c11 + c22;
  // Measured against the columns' own scales, so short or near-end handles don't pass for parallel ones.
  if (Math.abs(det) <= 1e-12 * c11 * c22) {
    // Rank one, as when both tangents run along one line: the least-norm lengths solve it where any do.
    const t2 = trace * trace;
    alpha1 = t2 > 0 ? (c11 * x1 + c12 * x2) / t2 : 0;
    alpha2 = t2 > 0 ? (c12 * x1 + c22 * x2) / t2 : 0;
  } else {
    alpha1 = (c22 * x1 - c12 * x2) / det;
    alpha2 = (c11 * x2 - c12 * x1) / det;
  }
  [alpha1, alpha2] = heldAboveFloor(alpha1, alpha2, { c11, c12, c22, x1, x2 }, 1e-6 * chord, chord);
  return {
    cp1: { x: a.x + tStart.x * alpha1, y: a.y + tStart.y * alpha1 },
    cp2: { x: e.x + tEnd.x * alpha2, y: e.y + tEnd.y * alpha2 },
    end: e,
    ts,
  };
}

/** The normal equations of the two handle lengths: `[c11 c12; c12 c22] α = [x1; x2]`. */
interface HandleEquations { c11: number; c12: number; c22: number; x1: number; x2: number }

/** Minimize the squared residual with both handle lengths bounded below. */
function heldAboveFloor(alpha1: number, alpha2: number, eq: HandleEquations, floor: number, chord: number): [number, number] {
  const { c11, c12, c22, x1, x2 } = eq;
  if (c11 === 0 && c22 === 0) return [chord / 3, chord / 3];
  if (alpha1 >= floor && alpha2 >= floor) return [alpha1, alpha2];
  const a = c11 > 0 ? Math.max(floor, (x1 - c12 * floor) / c11) : floor;
  const b = c22 > 0 ? Math.max(floor, (x2 - c12 * floor) / c22) : floor;
  const gainA = c11 * (a - floor) ** 2;
  const gainB = c22 * (b - floor) ** 2;
  return gainA >= gainB ? [a, floor] : [floor, b];
}

function reparameterize(
  samples: ReadonlyArray<Point>,
  ts: number[],
  a: Point,
  e: Point,
  fit: CubicFit,
): void {
  void a; void e;
  for (let i = 1; i < samples.length - 1; i++) {
    ts[i] = newtonRefineT(samples[i], ts[i], samples[0], fit.cp1, fit.cp2, samples[samples.length - 1]);
  }
}

function newtonRefineT(
  p: Point,
  t: number,
  p0: Point,
  p1: Point,
  p2: Point,
  p3: Point,
): number {
  // Q(t) - p, where Q is the cubic. Newton step uses Q'(t)·(Q(t)-p) and
  // a second-derivative correction.
  const u = 1 - t;
  const { x: qx, y: qy } = cubicPointAt(p0, p1, p2, p3, t);
  const qpx = 3*u*u*(p1.x - p0.x) + 6*u*t*(p2.x - p1.x) + 3*t*t*(p3.x - p2.x);
  const qpy = 3*u*u*(p1.y - p0.y) + 6*u*t*(p2.y - p1.y) + 3*t*t*(p3.y - p2.y);
  const qppx = 6*u*(p2.x - 2*p1.x + p0.x) + 6*t*(p3.x - 2*p2.x + p1.x);
  const qppy = 6*u*(p2.y - 2*p1.y + p0.y) + 6*t*(p3.y - 2*p2.y + p1.y);
  const dx = qx - p.x;
  const dy = qy - p.y;
  const numerator = dx * qpx + dy * qpy;
  const speed2 = qpx * qpx + qpy * qpy;
  const bend = dx * qppx + dy * qppy;
  const denominator = speed2 + bend;
  if (!(Math.abs(denominator) > 1e-12 * (speed2 + Math.abs(bend)))) return t;
  const next = t - numerator / denominator;
  if (next < 0) return 0;
  if (next > 1) return 1;
  return next;
}

function sub(a: Point, b: Point): Point {
  return { x: a.x - b.x, y: a.y - b.y };
}
function unit(v: Point): Point {
  const m = Math.hypot(v.x, v.y);
  if (m === 0) return { x: 0, y: 0 };
  return { x: v.x / m, y: v.y / m };
}

function emitStraightCubic(
  b: PathBuilder,
  a: Point,
  c: Point,
): void {
  // cp1 at 1/3 along chord, cp2 at 2/3 — the canonical straight cubic.
  const cp1x = a.x + (c.x - a.x) / 3;
  const cp1y = a.y + (c.y - a.y) / 3;
  const cp2x = a.x + (2 * (c.x - a.x)) / 3;
  const cp2y = a.y + (2 * (c.y - a.y)) / 3;
  b.curveTo(cp1x, cp1y, cp2x, cp2y, c.x, c.y);
}
