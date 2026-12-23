/** One segment of a grown contour moved out by the distance, and a round join's arc. */
import { cubicEvalAt } from '../curve';
import { lerp } from '../scalar';
import { splitSegment, lineSegment, type CubicSegment } from './cubicContours';

type Pt = [number, number];
type Seg = CubicSegment;

/** Most times one curve is split; each split halves a piece's turn, so only rounding can reach it. */
const MAX_DEPTH = 24;
const SAMPLES = [0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.9];
/** A handle no longer than this counts as absent. */
const NO_LENGTH = 1e-12;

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

/** A stretch of a curve by its ends and its three handle vectors, each from one control to the next. A third of the
 *  curve's derivative is the quadratic with these as its controls, which splitting keeps exact for however short a
 *  stretch, where differences of the split controls would be rounding. */
interface Piece {
  p0: Pt;
  p3: Pt;
  h: [Pt, Pt, Pt];
}

/**
 * `seg` moved out by `d`, every piece within the tolerance of the true
 * offset. A piece takes the offset's own ends and first derivatives. One that
 * strays is split where the curve has made half its turn, so a turn packed
 * into a sliver of the curve is found; a stretch short beside the tolerance
 * is an arc about it.
 */
export function offsetSeg(seg: Seg, ctx: Ctx): Seg[] {
  const c = seg.c;
  const { d } = ctx;
  if (seg.line) {
    const n = normal(startTangent(c), ctx.sigma);
    return [lineSegment(c[0] + n[0] * d, c[1] + n[1] * d, c[6] + n[0] * d, c[7] + n[1] * d)];
  }
  const vector = (i: 0 | 2 | 4): Pt => {
    const x = c[i + 2]! - c[i]!, y = c[i + 3]! - c[i + 1]!;
    return Math.hypot(x, y) <= NO_LENGTH ? [0, 0] : [x, y];
  };
  const extent = Math.max(...c.map(Math.abs)) + d;
  const out: Seg[] = [];
  // Nothing asked finer than the arithmetic holds.
  const tol = Math.max(ctx.tol, d * 1e-9, extent * 1e-12);
  offsetPiece({ p0: [c[0], c[1]], p3: [c[6], c[7]], h: [vector(0), vector(2), vector(4)] }, { ...ctx, tol }, 0, out);
  return out;
}

function offsetPiece(p: Piece, ctx: Ctx, depth: number, out: Seg[]): void {
  const fit = matched(p, ctx);
  const turn = turnOf(p.h);
  // A turn packed between two samples shows where a part of it is made.
  if (!strays(p, fit.c, SAMPLES, ctx) && !strays(p, fit.c, [0.25, 0.5, 0.75].map((share) => turnedBy(p.h, turn, share)), ctx)) {
    out.push(fit);
    return;
  }
  const bend = inflection(p.h);
  if (bend === null && !(ctx.d * Math.abs(turn) > ctx.tol)) {
    out.push(carried(p, ctx));
    return;
  }
  if (depth >= MAX_DEPTH || (bend === null && p.h.reduce((sum, v) => sum + Math.hypot(...v), 0) <= ctx.tol / 2)) {
    out.push(...swept(p, turn, ctx));
    return;
  }
  for (const part of splitPiece(p, bend ?? turnedBy(p.h, turn, 0.5))) offsetPiece(part, ctx, depth + 1, out);
}

const cross = (a: Pt, b: Pt): number => a[0] * b[1] - a[1] * b[0];
const mix = (a: Pt, b: Pt, t: number): Pt => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const quadAt = ([a, b, c]: Piece['h'], t: number): Pt => mix(mix(a, b, t), mix(b, c, t), t);
const firstOf = (a: Pt, b: Pt, c: Pt): Pt => unit(...a, 0) ?? unit(...b, 0) ?? unit(...c, 0) ?? [1, 0];

/** How fast the heading turns, per unit of the curve's parameter, at the end whose handle vectors run `a`, `b`, `c`
 *  inward; where the handle is absent, the rate its neighbors leave in the limit. */
function turnRate(a: Pt, b: Pt, c: Pt): number {
  const aa = a[0] ** 2 + a[1] ** 2;
  if (aa > 0) return (2 * cross(a, b)) / aa;
  const bb = b[0] ** 2 + b[1] ** 2;
  return bb > 0 ? cross(b, c) / (2 * bb) : 0;
}

/** `p`'s offset drawn as the one cubic with its ends and first derivatives. */
function matched({ p0, p3, h: [a, b, c] }: Piece, { d, sigma }: Ctx): Seg {
  const t0 = firstOf(a, b, c), t1 = firstOf(c, b, a);
  const g0 = (sigma * d * turnRate(a, b, c)) / 3, g1 = (-sigma * d * turnRate(c, b, a)) / 3;
  const n0 = normal(t0, sigma), n1 = normal(t1, sigma);
  const x0 = p0[0] + n0[0] * d, y0 = p0[1] + n0[1] * d, x3 = p3[0] + n1[0] * d, y3 = p3[1] + n1[1] * d;
  return {
    c: [x0, y0, x0 + a[0] + t0[0] * g0, y0 + a[1] + t0[1] * g0, x3 - c[0] - t1[0] * g1, y3 - c[1] - t1[1] * g1, x3, y3],
    line: false,
  };
}

/** `p` itself moved out, each half by its own end's normal: off by no more than the distance times its turn. */
function carried({ p0, p3, h: [a, b, c] }: Piece, { d, sigma }: Ctx): Seg {
  const n0 = normal(firstOf(a, b, c), sigma), n1 = normal(firstOf(c, b, a), sigma);
  const x0 = p0[0] + n0[0] * d, y0 = p0[1] + n0[1] * d, x3 = p3[0] + n1[0] * d, y3 = p3[1] + n1[1] * d;
  return { c: [x0, y0, x0 + a[0], y0 + a[1], x3 - c[0], y3 - c[1], x3, y3], line: false };
}

/** The arc `p`'s normals sweep, its center carried from one end of `p` to the other: off by no more than its length. */
function swept({ p0, p3, h: [a, b, c] }: Piece, turn: number, { d, sigma, tol }: Ctx): Seg[] {
  const arcs = arc(p0, d, normal(firstOf(a, b, c), sigma), turn, tol / 2);
  const dx = p3[0] - p0[0], dy = p3[1] - p0[1];
  return arcs.map(({ c: q }, i) => {
    const s = i / arcs.length, e = (i + 1) / arcs.length;
    return {
      c: [q[0] + dx * s, q[1] + dy * s, q[2] + dx * s, q[3] + dy * s, q[4] + dx * e, q[5] + dy * e, q[6] + dx * e, q[7] + dy * e],
      line: false,
    };
  });
}

function splitPiece({ p0, p3, h: [a, b, c] }: Piece, t: number): [Piece, Piece] {
  const ab = mix(a, b, t), bc = mix(b, c, t), m = mix(ab, bc, t);
  const by = (v: Pt, k: number): Pt => [v[0] * k, v[1] * k];
  const at: Pt = [p0[0] + (a[0] + ab[0] + m[0]) * t, p0[1] + (a[1] + ab[1] + m[1]) * t];
  return [
    { p0, p3: at, h: [by(a, t), by(ab, t), by(m, t)] },
    { p0: at, p3, h: [by(m, 1 - t), by(bc, 1 - t), by(c, 1 - t)] },
  ];
}

/** Where a curve with these handle vectors turns from bending one way to the other, or null. */
function inflection([a, b, c]: Piece['h']): number | null {
  const t = crossingOf(cross(a, b), cross(a, c) / 2, cross(b, c));
  return t !== null && t > 1e-9 && t < 1 - 1e-9 ? t : null;
}

/** Where in (0, 1) the quadratic with controls `g0`, `g1`, `g2` changes sign, or null; the earlier of two. */
function crossingOf(g0: number, g1: number, g2: number): number | null {
  const disc = g1 * g1 - g0 * g2;
  if (!(disc > 0)) return null;
  // In s = t / (1 − t), g2·s² + 2·g1·s + g0, by the sum that does not cancel.
  const q = -(g1 + (g1 < 0 ? -1 : 1) * Math.sqrt(disc));
  const s = Math.min(...[q / g2, g0 / q].filter((root) => root > 0));
  return s < Infinity ? s / (1 + s) : null;
}

/** The angle the heading turns through, for handle vectors with no {@link inflection}: up to a full turn either way. */
function turnOf([a, b, c]: Piece['h']): number {
  const t0 = firstOf(a, b, c), t1 = firstOf(c, b, a);
  const turn = Math.atan2(cross(t0, t1), t0[0] * t1[0] + t0[1] * t1[1]);
  const way = cross(a, b) + cross(a, c) + cross(b, c);
  return Math.abs(turn) > 1e-9 && way !== 0 && turn > 0 !== way > 0 ? turn - Math.sign(turn) * 2 * Math.PI : turn;
}

/** Where the heading has made `share` of `turn`, a half or a part no more than half a turn from either end. */
function turnedBy(h: Piece['h'], turn: number, share: number): number {
  const [x, y] = firstOf(...h);
  const cos = Math.cos(turn * share), sin = Math.sin(turn * share);
  const toward: Pt = [x * cos - y * sin, x * sin + y * cos];
  return crossingOf(cross(toward, h[0]), cross(toward, h[1]), cross(toward, h[2])) ?? 0.5;
}

/** Whether `q` lies past the tolerance from `p`'s true offset at any of `ts`. */
function strays({ p0, p3, h }: Piece, q: Seg['c'], ts: readonly number[], ctx: Ctx): boolean {
  return ts.some((t) => {
    const heading = unit(...quadAt(h, t), 0);
    if (!heading) return false;
    const n = normal(heading, ctx.sigma);
    const [bx, by] = cubicEvalAt(...p0, p0[0] + h[0][0], p0[1] + h[0][1], p3[0] - h[2][0], p3[1] - h[2][1], ...p3, t);
    const [ox, oy] = cubicEvalAt(...q, t);
    return Math.hypot(ox - bx - n[0] * ctx.d, oy - by - n[1] * ctx.d) > ctx.tol;
  });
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

export function startTangent(c: Seg['c']): Pt {
  return unit(c[2] - c[0], c[3] - c[1]) ?? unit(c[4] - c[0], c[5] - c[1]) ?? unit(c[6] - c[0], c[7] - c[1]) ?? [1, 0];
}

export function endTangent(c: Seg['c']): Pt {
  return unit(c[6] - c[4], c[7] - c[5]) ?? unit(c[6] - c[2], c[7] - c[3]) ?? unit(c[6] - c[0], c[7] - c[1]) ?? [1, 0];
}

function unit(x: number, y: number, least = NO_LENGTH): Pt | null {
  const l = Math.hypot(x, y);
  return l <= least ? null : [x / l, y / l];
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

