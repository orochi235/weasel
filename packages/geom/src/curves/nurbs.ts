import type { CurveRepresentation, Discriminator, SharedAnchor } from './types';
import { polygonPathFrom } from '../paths/pathOrigin';
import { PATH_L, PATH_M } from '../commands';
import { clamp01, lerp } from '../scalar';
import { DEFAULT_FLATTEN_TOLERANCE, MAX_FLATTEN_DEPTH } from '../flatten';
import { curvatureFromDerivatives, tangentFromDerivative } from '../paths/curvature';
import { pointSegmentDistance } from '../points2';

const DEGREE = 3;
const WEIGHT_MIN = 1e-3;
const WEIGHT_MAX = 8;
const FLATTEN_SAMPLES = 64;

/** Build a uniform open knot vector. For n control points and degree p,
 *  knot vector length is n + p + 1: the first p+1 knots are 0, the last
 *  p+1 knots are 1, intermediate knots are evenly spaced. Standard
 *  "clamped" form so the curve passes through first and last anchors. */
/** The degree NURBS draws `n` anchors at, and its nonempty knot spans: the curve's pieces. */
function spansOf(n: number): { degree: number; spans: number } {
  const degree = Math.min(DEGREE, n - 1);
  return { degree, spans: n - degree };
}

function openUniformKnots(n: number, p = DEGREE): number[] {
  const m = n + p + 1;
  const knots: number[] = [];
  for (let i = 0; i < m; i++) {
    if (i <= p) knots.push(0);
    else if (i >= n) knots.push(1);
    else knots.push((i - p) / (n - p));
  }
  return knots;
}

function findSpan(n: number, p: number, u: number, knots: readonly number[]): number {
  if (u >= knots[n]) return n - 1;
  if (u <= knots[p]) return p;
  let lo = p;
  let hi = n;
  let mid = (lo + hi) >> 1;
  while (u < knots[mid] || u >= knots[mid + 1]) {
    if (u < knots[mid]) hi = mid;
    else lo = mid;
    mid = (lo + hi) >> 1;
  }
  return mid;
}

function basisFunctions(i: number, u: number, p: number, knots: number[]): number[] {
  const N = new Array<number>(p + 1).fill(0);
  N[0] = 1;
  const left = new Array<number>(p + 1).fill(0);
  const right = new Array<number>(p + 1).fill(0);
  for (let j = 1; j <= p; j++) {
    left[j] = u - knots[i + 1 - j];
    right[j] = knots[i + j] - u;
    let saved = 0;
    for (let r = 0; r < j; r++) {
      const temp = N[r] / (right[r + 1] + left[j - r]);
      N[r] = saved + right[r + 1] * temp;
      saved = left[j - r] * temp;
    }
    N[j] = saved;
  }
  return N;
}

function sliderWeightOf(a: SharedAnchor): number {
  const w = a.weight ?? 1;
  return Math.max(WEIGHT_MIN, Math.min(WEIGHT_MAX, w));
}

type WeightedAnchor = Pick<SharedAnchor, 'x' | 'y'> & { weight: number };

function validWeight(weight: number | undefined): number {
  const w = weight ?? 1;
  return Number.isFinite(w) && w > 0 ? w : 0;
}

function normalizedAnchors(anchors: readonly SharedAnchor[]): WeightedAnchor[] {
  let largest = 0;
  for (const { weight } of anchors) largest = Math.max(largest, validWeight(weight));
  return anchors.map(({ x, y, weight }) => {
    const w = validWeight(weight);
    return { x, y, weight: w ? Math.max(Number.MIN_VALUE, w / largest) : WEIGHT_MIN };
  });
}

function evalNurbs(
  anchors: readonly WeightedAnchor[], u: number,
  p = Math.min(DEGREE, anchors.length - 1),
  knots = openUniformKnots(anchors.length, p),
): { x: number; y: number } {
  const n = anchors.length;
  if (n === 0) return { x: 0, y: 0 };
  if (n === 1) return { x: anchors[0].x, y: anchors[0].y };
  const clamped = clamp01(u);
  const span = findSpan(n, p, clamped, knots);
  const N = basisFunctions(span, clamped, p, knots);
  let wx = 0;
  let wy = 0;
  let wTotal = 0;
  for (let j = 0; j <= p; j++) {
    const idx = span - p + j;
    const a = anchors[idx];
    const w = a.weight;
    wx += N[j] * w * a.x;
    wy += N[j] * w * a.y;
    wTotal += N[j] * w;
  }
  if (wTotal === 0) return { x: anchors[0].x, y: anchors[0].y };
  return { x: wx / wTotal, y: wy / wTotal };
}

/** A weighted point: `[w·x, w·y, w]`. */
type Homogeneous = readonly [number, number, number];

const perPart = (f: (i: 0 | 1 | 2) => number): Homogeneous => [f(0), f(1), f(2)];

const mix = (a: Homogeneous, b: Homogeneous, t: number): Homogeneous => perPart((i) => lerp(a[i], b[i], t));

const project = ([x, y, w]: Homogeneous) => ({ x: x / w, y: y / w });

/** The stretch from `u0` to `u1` of the curve, inside knot span `span`, as the control points of a rational
 *  Bézier, measured from `(ox, oy)`: each is the spline's blossom at a mix of the two ends. */
function rationalPiece(
  anchors: readonly WeightedAnchor[], knots: readonly number[], p: number, span: number, u0: number, u1: number, ox = 0, oy = 0,
): Homogeneous[] {
  const out: Homogeneous[] = [];
  for (let k = 0; k <= p; k++) {
    const d = anchors.slice(span - p, span + 1).map((a): Homogeneous => {
      const w = a.weight;
      return [w * (a.x - ox), w * (a.y - oy), w];
    });
    for (let r = 1; r <= p; r++) {
      const u = r <= k ? u1 : u0;
      for (let j = p; j >= r; j--) {
        const lo = knots[span - p + j], hi = knots[span + 1 + j - r];
        d[j] = mix(d[j - 1], d[j], (u - lo) / (hi - lo));
      }
    }
    out.push(d[p]);
  }
  return out;
}

/** Points along rational Bézier `c` past its start, short of its end, wherever a chord would stray from it by more
 *  than the flattening tolerance. The weights are positive, so the projected control points bound the curve. */
function splitUntilFlat(c: readonly Homogeneous[], out: number[], depth = 0): void {
  const pts = c.map(project);
  const a = pts[0], b = pts[pts.length - 1];
  if (depth >= MAX_FLATTEN_DEPTH
    || pts.every((q) => pointSegmentDistance(q.x, q.y, a.x, a.y, b.x, b.y) <= DEFAULT_FLATTEN_TOLERANCE)) return;
  let row = c;
  const left = [row[0]], right = [row[row.length - 1]];
  while (row.length > 1) {
    const from = row;
    row = from.slice(1).map((q, i) => mix(from[i], q, 0.5));
    left.push(row[0]);
    right.unshift(row[row.length - 1]);
  }
  splitUntilFlat(left, out, depth + 1);
  const m = project(row[0]);
  out.push(m.x, m.y);
  splitUntilFlat(right, out, depth + 1);
}

/** The first and second derivatives of the curve in `t`, by the quotient rule on its weighted form. */
function derivativesAt(
  anchors: readonly WeightedAnchor[], t: number, p: number, knots: readonly number[],
): Parameters<typeof curvatureFromDerivatives> {
  const u = clamp01(t);
  const span = findSpan(anchors.length, p, u, knots);
  const width = knots[span + 1] - knots[span];
  const s = (u - knots[span]) / width;
  // Each level of de Casteljau holds one derivative more in its differences.
  const origin = anchors[span - p];
  let row = rationalPiece(anchors, knots, p, span, knots[span], knots[span + 1], origin.x, origin.y);
  const controls = row.map(project);
  let reach = 0;
  for (let i = 1; i < controls.length; i++) {
    reach += Math.hypot(controls[i].x - controls[i - 1].x, controls[i].y - controls[i - 1].y);
  }
  let d1: Homogeneous = [0, 0, 0], d2 = d1;
  while (row.length > 1) {
    const from = row;
    if (from.length === 3) {
      const k = (p * (p - 1)) / (width * width);
      d2 = perPart((i) => k * (from[0][i] - 2 * from[1][i] + from[2][i]));
    } else if (from.length === 2) {
      d1 = perPart((i) => (p / width) * (from[1][i] - from[0][i]));
    }
    row = from.slice(1).map((q, i) => mix(from[i], q, s));
  }
  const [nx, ny, w] = row[0];
  const x1 = (d1[0] - d1[2] * (nx / w)) / w, y1 = (d1[1] - d1[2] * (ny / w)) / w;
  return [
    { x: x1, y: y1 },
    { x: (d2[0] - 2 * d1[2] * x1 - d2[2] * (nx / w)) / w, y: (d2[1] - 2 * d1[2] * y1 - d2[2] * (ny / w)) / w },
    reach,
  ];
}

/** NURBS: anchors act as weighted control points the curve is pulled toward rather than passing through. Flattened to line segments when converted to a path. */
export const nurbs: CurveRepresentation = {
  kind: 'nurbs',
  label: 'NURBS',
  prepare(anchors) {
    const snapshot = normalizedAnchors(anchors);
    const p = Math.min(DEGREE, snapshot.length - 1);
    const knots = openUniformKnots(snapshot.length, p);
    return {
      pointAt: (t) => evalNurbs(snapshot, t, p, knots),
      tangentAt: (t) => {
        if (snapshot.length < 2) return { x: 0, y: 0 };
        const [d1, , reach] = derivativesAt(snapshot, t, p, knots);
        return tangentFromDerivative(d1, reach);
      },
      curvatureAt: (t) => snapshot.length < 2 ? 0 : curvatureFromDerivatives(...derivativesAt(snapshot, t, p, knots)),
    };
  },
  evaluate(anchors, t) {
    return nurbs.prepare(anchors).pointAt(t);
  },
  toPath(anchors) {
    if (anchors.length < 2) {
      return { kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero' };
    }
    const snapshot = normalizedAnchors(anchors);
    const cmds: number[] = [PATH_M];
    const xs: number[] = [];
    const { degree, spans } = spansOf(anchors.length);
    const knots = openUniformKnots(anchors.length, degree);
    const perSpan = Math.max(2, Math.ceil(FLATTEN_SAMPLES / spans));
    const samples = spans * perSpan;
    for (let s = 0; s <= samples; s++) {
      if (s > 0) {
        const span = degree + Math.floor((s - 1) / perSpan);
        splitUntilFlat(rationalPiece(snapshot, knots, degree, span, (s - 1) / samples, s / samples), xs);
      }
      const p = evalNurbs(snapshot, s / samples, degree, knots);
      xs.push(p.x, p.y);
    }
    while (cmds.length < xs.length / 2) cmds.push(PATH_L);
    return polygonPathFrom(cmds, xs, 'nonzero');
  },
  segmentCount(anchors) {
    return anchors.length < 2 ? 0 : spansOf(anchors.length).spans;
  },
  curvatureAt(anchors, t) {
    return nurbs.prepare(anchors).curvatureAt(t);
  },
  discriminators(anchors) {
    const out: Discriminator[] = [];
    for (let i = 0; i < anchors.length; i++) {
      out.push({
        kind: 'slider',
        label: `w${i}`,
        anchorIndex: i,
        field: 'weight',
        min: WEIGHT_MIN,
        max: WEIGHT_MAX,
        step: 0.1,
        value: sliderWeightOf(anchors[i]),
      });
    }
    return out;
  },
};
