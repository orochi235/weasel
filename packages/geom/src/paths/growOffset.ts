/** One segment of a grown contour moved out by the distance, and a round join's arc. */
import { cubicEvalAt } from '../curve';
import { splitSegment, lineSegment, type CubicSegment } from './cubicContours';

type Pt = [number, number];
type Seg = CubicSegment;

const MAX_DEPTH = 6;
const SAMPLES = [0.2, 0.35, 0.5, 0.65, 0.8];

/** How {@link offsetSeg} and the joins grow a contour. */
export interface Ctx {
  d: number;
  sigma: number;
  tol: number;
  join: 'miter' | 'round';
  miterLimit: number;
}

/** The most cubics one round join is cut into, however tight the tolerance. */
const MAX_ARC_PARTS = 256;

/** How far a cubic drawing `step` radians of a circle of radius `r` strays from it at most. */
const arcError = (r: number, step: number): number => {
  const q = Math.abs(step) / 4;
  return (r * 2 * Math.sin(q) ** 6) / (27 * Math.cos(q) ** 2);
};

/** A circular arc about `c` of radius `r`, from normal `n0` turning by
 *  `sweep`, in as many cubics as keep it within `tol` of the circle. */
export function arc(c: Pt, r: number, n0: Pt, sweep: number, tol: number): Seg[] {
  let parts = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)));
  while (parts < MAX_ARC_PARTS && arcError(r, sweep / parts) > tol) parts++;
  const step = sweep / parts;
  const h = (4 / 3) * Math.tan(step / 4) * r;
  const start = Math.atan2(n0[1], n0[0]);
  const out: Seg[] = [];
  for (let i = 0; i < parts; i++) {
    const t0 = start + step * i,
      t1 = t0 + step;
    const x0 = c[0] + Math.cos(t0) * r,
      y0 = c[1] + Math.sin(t0) * r;
    const x3 = c[0] + Math.cos(t1) * r,
      y3 = c[1] + Math.sin(t1) * r;
    out.push({
      c: [x0, y0, x0 - Math.sin(t0) * h, y0 + Math.cos(t0) * h, x3 + Math.sin(t1) * h, y3 - Math.cos(t1) * h, x3, y3],
      line: false,
    });
  }
  return out;
}

/**
 * `seg` moved out by `d`. A curve's ends move along their normals and its
 * handles scale by `1 + d·κ`, which matches the offset's first derivative
 * there; a piece that strays past the tolerance is split and retried.
 */
export function offsetSeg(seg: Seg, ctx: Ctx, depth: number): Seg[] {
  const c = seg.c;
  const n0 = normal(startTangent(c), ctx.sigma),
    n1 = normal(endTangent(c), ctx.sigma);
  const { d } = ctx;
  if (seg.line) return [lineSegment(c[0] + n0[0] * d, c[1] + n0[1] * d, c[6] + n0[0] * d, c[7] + n0[1] * d)];
  const k0 = Math.max(0, 1 + ctx.sigma * d * curvatureAt(c, 0));
  const k1 = Math.max(0, 1 + ctx.sigma * d * curvatureAt(c, 1));
  const q0x = c[0] + n0[0] * d,
    q0y = c[1] + n0[1] * d;
  const q3x = c[6] + n1[0] * d,
    q3y = c[7] + n1[1] * d;
  const out: Seg = {
    c: [
      q0x,
      q0y,
      q0x + (c[2] - c[0]) * k0,
      q0y + (c[3] - c[1]) * k0,
      q3x + (c[4] - c[6]) * k1,
      q3y + (c[5] - c[7]) * k1,
      q3x,
      q3y,
    ],
    line: false,
  };
  if (depth >= MAX_DEPTH || offsetError(c, out.c, ctx) <= ctx.tol) return [out];
  const [l, r] = splitSegment(seg, 0.5);
  return [...offsetSeg(l, ctx, depth + 1), ...offsetSeg(r, ctx, depth + 1)];
}

function offsetError(c: Seg['c'], q: Seg['c'], ctx: Ctx): number {
  let worst = 0;
  for (const t of SAMPLES) {
    const [dx, dy] = derivative(c, t);
    const len = Math.hypot(dx, dy);
    if (len < 1e-12) continue;
    const [bx, by] = cubicEvalAt(...c, t);
    const tx = bx + ((ctx.sigma * dy) / len) * ctx.d,
      ty = by - ((ctx.sigma * dx) / len) * ctx.d;
    const [ox, oy] = cubicEvalAt(...q, t);
    worst = Math.max(worst, Math.hypot(ox - tx, oy - ty));
  }
  return worst;
}

function derivative(c: Seg['c'], t: number): Pt {
  const u = 1 - t;
  const a = 3 * u * u,
    b = 6 * u * t,
    e = 3 * t * t;
  return [
    a * (c[2] - c[0]) + b * (c[4] - c[2]) + e * (c[6] - c[4]),
    a * (c[3] - c[1]) + b * (c[5] - c[3]) + e * (c[7] - c[5]),
  ];
}

/** Signed curvature at an end, positive turning left; 0 where the handle is
 *  absent, whose offset handle is then absent too. */
function curvatureAt(c: Seg['c'], end: 0 | 1): number {
  const [d1x, d1y] = end === 0 ? [c[2] - c[0], c[3] - c[1]] : [c[6] - c[4], c[7] - c[5]];
  const [d2x, d2y] =
    end === 0 ? [c[0] - 2 * c[2] + c[4], c[1] - 2 * c[3] + c[5]] : [c[6] - 2 * c[4] + c[2], c[7] - 2 * c[5] + c[3]];
  const len = Math.hypot(d1x, d1y);
  if (len < 1e-12) return 0;
  // B' = 3·d1, B'' = 6·d2: κ = (B'×B'')/|B'|³ = (2/3)(d1×d2)/|d1|³.
  return ((2 / 3) * (d1x * d2y - d1y * d2x)) / (len * len * len);
}

export function startTangent(c: Seg['c']): Pt {
  return unit(c[2] - c[0], c[3] - c[1]) ?? unit(c[4] - c[0], c[5] - c[1]) ?? unit(c[6] - c[0], c[7] - c[1]) ?? [1, 0];
}

export function endTangent(c: Seg['c']): Pt {
  return unit(c[6] - c[4], c[7] - c[5]) ?? unit(c[6] - c[2], c[7] - c[3]) ?? unit(c[6] - c[0], c[7] - c[1]) ?? [1, 0];
}

function unit(x: number, y: number): Pt | null {
  const l = Math.hypot(x, y);
  return l < 1e-12 ? null : [x / l, y / l];
}

/** The outward normal: right of travel for a positively wound region. */
export function normal(t: Pt, sigma: number): Pt {
  return [sigma * t[1], -sigma * t[0]];
}

/**
 * `seg` cut where it stops and turns back along itself, so each piece's
 * offset leaves and arrives on one side and the turn is joined like a corner.
 */
export function splitAtTurns(seg: Seg): Seg[] {
  if (seg.line) return [seg];
  const c = seg.c;
  const ts = [...derivativeRoots(c[0], c[2], c[4], c[6]), ...derivativeRoots(c[1], c[3], c[5], c[7])]
    .filter((t) => t > 1e-6 && t < 1 - 1e-6 && turnsAt(c, t))
    .sort((a, b) => a - b);
  const out: Seg[] = [];
  let rest = seg,
    at = 0;
  for (const t of ts) {
    if (t - at < 1e-6) continue;
    const [l, r] = splitSegment(rest, (t - at) / (1 - at));
    out.push(l);
    rest = r;
    at = t;
  }
  out.push(rest);
  return out;
}

/** Where one coordinate of a cubic stops moving: the roots of its derivative. */
function derivativeRoots(p0: number, p1: number, p2: number, p3: number): number[] {
  const a = -p0 + 3 * p1 - 3 * p2 + p3,
    b = 2 * (p0 - 2 * p1 + p2),
    k = p1 - p0;
  if (Math.abs(a) < 1e-12) return Math.abs(b) < 1e-12 ? [] : [-k / b];
  const disc = b * b - 4 * a * k;
  if (disc < 0) return [];
  const r = Math.sqrt(disc);
  return [(-b - r) / (2 * a), (-b + r) / (2 * a)];
}

/** Whether the curve heads opposite ways just before and just after `t`. */
function turnsAt(c: Seg['c'], t: number): boolean {
  const [ax, ay] = derivative(c, t - 1e-6),
    [bx, by] = derivative(c, t + 1e-6);
  return ax * bx + ay * by < 0;
}

