/**
 * Each constraint as residual rows: numbers that are all zero exactly when it
 * holds. Every row is in the path's units, so one tolerance reads them all.
 * Each row's derivatives are analytic, handed out one nonzero at a time.
 */

import { nearestOnCubic } from '../nearest';
import type { AnchorPair, PathConstraint } from './types';

/** The axes `horizontal` and `vertical` read: the x axis is `(cos, sin)`. */
export interface ConstraintFrame {
  cos: number;
  sin: number;
}

/** The frame turned `angle` radians from the world's axes. */
export function frameAt(angle = 0): ConstraintFrame {
  return { cos: Math.cos(angle), sin: Math.sin(angle) };
}

/**
 * Where a solve keeps its coordinates. `x` holds every anchor's position,
 * interleaved, then every anchor's in and out handle as offsets from it, so a
 * handle rides with its anchor and a constraint on handles reads only them.
 */
export interface ResidualSpace {
  frame: ConstraintFrame;
  /** Anchors. */
  count: number;
  projection?: Projection;
}

/** An axis-aligned map from an anchor's world to the frame a link was made in. */
export interface ConstraintProjection {
  scale: { x: number; y: number };
  offset: { x: number; y: number };
}

type Projection = ReadonlyMap<number, ConstraintProjection>;

/** Where anchor `i`'s in handle offset starts in a space of `count` anchors; its out handle follows. */
export const handleAt = (count: number, i: number): number => 2 * count + 4 * i;

/** Coordinates a space of `count` anchors holds. */
export const spaceSize = (count: number): number => 6 * count;

/** Takes one derivative: of residual row `row` (counted from the constraint's first) by coordinate `v`. */
export type Grad = (row: number, v: number, d: number) => void;

/** How many residual rows `c` writes. */
export function residualRows(c: PathConstraint): number {
  return c.kind === 'coincident' || c.kind === 'onPath' ? 2 : c.kind === 'fixed' ? 0 : 1;
}

/** Read one packed coordinate in the link's frame. Handles are offsets, so their translation cancels. */
function projected(x: ArrayLike<number>, count: number, v: number, projection: Projection | undefined): number {
  const map = projection?.get(v < 2 * count ? v >> 1 : (v - 2 * count) >> 2);
  if (!map) return x[v];
  const axis = v % 2 === 0 ? 'x' : 'y';
  return x[v] * map.scale[axis] + (v < 2 * count ? map.offset[axis] : 0);
}

/** The cubic from anchor `a` to anchor `b`, by `a`'s out handle and `b`'s in handle: [x0, y0, … x3, y3]. */
function segmentCubic(read: (v: number) => number, count: number, [a, b]: AnchorPair): number[] {
  const out = handleAt(count, a) + 2;
  const inn = handleAt(count, b);
  return [
    read(2 * a), read(2 * a + 1),
    read(2 * a) + read(out), read(2 * a + 1) + read(out + 1),
    read(2 * b) + read(inn), read(2 * b + 1) + read(inn + 1),
    read(2 * b), read(2 * b + 1),
  ];
}

/** The parameter of the point on `c`'s segment nearest its anchor, in the link's frame. */
export function nearestParam(
  c: PathConstraint & { kind: 'onPath' }, x: ArrayLike<number>, count: number, projection?: Projection,
): number {
  const read = (v: number) => projected(x, count, v, projection);
  const q = segmentCubic(read, count, c.segment);
  return nearestOnCubic(read(2 * c.anchor), read(2 * c.anchor + 1), q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]).t;
}

function coordinateScale(projection: Projection | undefined, count: number, v: number): number {
  const a = v < 2 * count ? v >> 1 : (v - 2 * count) >> 2;
  return projection?.get(a)?.scale[v % 2 === 0 ? 'x' : 'y'] ?? 1;
}

/** The anchor less the point at parameter `x[param]` on the segment, as two rows. */
function onPathRows(
  c: PathConstraint & { kind: 'onPath' },
  x: ArrayLike<number>,
  { count, projection }: ResidualSpace,
  out: Float64Array,
  at: number,
  grad: Grad | undefined,
  param: number,
): void {
  const t = x[param];
  const read = (v: number) => projected(x, count, v, projection);
  const q = segmentCubic(read, count, c.segment);
  const w = bernstein(t);
  for (let k = 0; k < 2; k++) {
    out[at + k] = read(2 * c.anchor + k) - cubicAt(q, w, k);
  }
  if (!grad) return;
  // Apply the chain rule back to each world coordinate. The curve parameter is frame-independent.
  const put = (k: number, v: number, d: number) => grad(k, v, d * coordinateScale(projection, count, v));
  const [a, b] = c.segment;
  const speed = paramSpeed(q, t);
  for (let k = 0; k < 2; k++) {
    put(k, 2 * c.anchor + k, 1);
    put(k, 2 * a + k, -(w[0] + w[1]));
    put(k, 2 * b + k, -(w[2] + w[3]));
    put(k, handleAt(count, a) + 2 + k, -w[1]);
    put(k, handleAt(count, b) + k, -w[2]);
    grad(k, param, -speed[k]);
  }
}

const bernstein = (t: number) => {
  const s = 1 - t;
  return [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
};

const cubicAt = (q: readonly number[], w: readonly number[], k: number) =>
  w[0] * q[k] + w[1] * q[2 + k] + w[2] * q[4 + k] + w[3] * q[6 + k];

/**
 * How the point at `t` on cubic `q` moves with `t`. Where the curve stops — at an end whose handle
 * has no length — the derivative is zero and a solve could never move `t` off it, so the secant
 * toward the middle of the segment stands in for it.
 */
function paramSpeed(q: readonly number[], t: number): [number, number] {
  const s = 1 - t;
  const d = (k: number) => 3 * s * s * (q[2 + k] - q[k]) + 6 * s * t * (q[4 + k] - q[2 + k]) + 3 * t * t * (q[6 + k] - q[4 + k]);
  const speed: [number, number] = [d(0), d(1)];
  const extent = Math.hypot(q[6] - q[0], q[7] - q[1]) + Math.hypot(q[2] - q[0], q[3] - q[1]) + Math.hypot(q[6] - q[4], q[7] - q[5]);
  if (Math.hypot(speed[0], speed[1]) > 1e-9 * extent) return speed;
  const h = t < 0.5 ? 0.5 : -0.5;
  const [w, wh] = [bernstein(t), bernstein(t + h)];
  return [(cubicAt(q, wh, 0) - cubicAt(q, w, 0)) / h, (cubicAt(q, wh, 1) - cubicAt(q, w, 1)) / h];
}

/**
 * The angle between anchor `i`'s in handle and its out handle turned round,
 * times the geometric mean of their lengths: zero exactly when they point
 * apart along one line. Zero when either has no length.
 */
function tangentRow(x: ArrayLike<number>, count: number, i: number, grad: Grad | undefined): number {
  const h = handleAt(count, i);
  const px = x[h];
  const py = x[h + 1];
  const qx = x[h + 2];
  const qy = x[h + 3];
  const pp = px * px + py * py;
  const qq = qx * qx + qy * qy;
  const scale = Math.sqrt(Math.sqrt(pp) * Math.sqrt(qq));
  if (scale < 1e-9) return 0;
  const theta = Math.atan2(-(px * qy - py * qx), -(px * qx + py * qy));
  if (grad) {
    // r = θ L: ∂θ/∂p = (py, -px) / |p|², ∂θ/∂q = (-qy, qx) / |q|², ∂L = (L / 2) (p / |p|², q / |q|²).
    const k = theta / 2;
    grad(0, h, scale * (py / pp + (k * px) / pp));
    grad(0, h + 1, scale * (-px / pp + (k * py) / pp));
    grad(0, h + 2, scale * (-qy / qq + (k * qx) / qq));
    grad(0, h + 3, scale * (qx / qq + (k * qy) / qq));
  }
  return theta * scale;
}

const dx = (x: ArrayLike<number>, [a, b]: AnchorPair) => x[2 * b] - x[2 * a];
const dy = (x: ArrayLike<number>, [a, b]: AnchorPair) => x[2 * b + 1] - x[2 * a + 1];

/** `d` times the derivative of segment `s`'s vector by its own `(gx, gy)`, spread onto its two ends. */
function segmentGrad(grad: Grad, row: number, [a, b]: AnchorPair, gx: number, gy: number): void {
  grad(row, 2 * b, gx);
  grad(row, 2 * b + 1, gy);
  grad(row, 2 * a, -gx);
  grad(row, 2 * a + 1, -gy);
}

/**
 * Segment `s`'s length, its derivative handed to `grad` times `sign`. A segment
 * with no length has no direction: any unit vector is a gradient of the length
 * there, so it takes the one halfway between `frame`'s axes, which a
 * `horizontal` or `vertical` on the segment can still turn as the solve opens it.
 */
function lengthOf(
  x: ArrayLike<number>, s: AnchorPair, frame: ConstraintFrame, grad: Grad | undefined, row: number, sign: number,
): number {
  const ux = dx(x, s);
  const uy = dy(x, s);
  const len = Math.hypot(ux, uy);
  if (!grad) return len;
  if (len > 1e-12) segmentGrad(grad, row, s, (sign * ux) / len, (sign * uy) / len);
  else segmentGrad(grad, row, s, (sign * (frame.cos - frame.sin)) / Math.SQRT2, (sign * (frame.sin + frame.cos)) / Math.SQRT2);
  return len;
}

/**
 * The cross (`parallel`) or dot (`perpendicular`) product of two segments,
 * over the geometric mean of their lengths: the sine or cosine of the angle
 * between them, times a length. Zero when either segment has no length,
 * which leaves the angle undefined rather than wrong.
 */
function angleRow(
  x: ArrayLike<number>,
  s: readonly [AnchorPair, AnchorPair],
  cross: boolean,
  grad: Grad | undefined,
  row: number,
): number {
  const ux = dx(x, s[0]);
  const uy = dy(x, s[0]);
  const vx = dx(x, s[1]);
  const vy = dy(x, s[1]);
  const uu = ux * ux + uy * uy;
  const vv = vx * vx + vy * vy;
  const scale = Math.sqrt(Math.sqrt(uu) * Math.sqrt(vv));
  if (scale < 1e-9) return 0;
  const g = cross ? ux * vy - uy * vx : ux * vx + uy * vy;
  const f = g / scale;
  if (grad) {
    // f = g / S with S = sqrt(|u| |v|): ∂f = ∂g / S - (f / 2) (u / |u|² + v / |v|²).
    const [gux, guy, gvx, gvy] = cross ? [vy, -vx, -uy, ux] : [vx, vy, ux, uy];
    segmentGrad(grad, row, s[0], gux / scale - (f / 2) * (ux / uu), guy / scale - (f / 2) * (uy / uu));
    segmentGrad(grad, row, s[1], gvx / scale - (f / 2) * (vx / vv), gvy / scale - (f / 2) * (vy / vv));
  }
  return f;
}

/**
 * Write `c`'s residual rows for coordinates `x`, laid out as `space` says, into
 * `out` at `at`, and hand each nonzero derivative to `grad` when given. An
 * `onPath` constraint reads its parameter from `x[param]`.
 */
export function writeResiduals(
  c: PathConstraint,
  x: ArrayLike<number>,
  space: ResidualSpace,
  out: Float64Array,
  at: number,
  grad?: Grad,
  param = -1,
): void {
  const { frame } = space;
  switch (c.kind) {
    case 'fixed': return;
    case 'onPath':
      onPathRows(c, x, space, out, at, grad, param);
      return;
    case 'tangent':
      out[at] = tangentRow(x, space.count, c.anchor, grad);
      return;
    case 'horizontal':
      out[at] = -frame.sin * dx(x, c.segment) + frame.cos * dy(x, c.segment);
      if (grad) segmentGrad(grad, 0, c.segment, -frame.sin, frame.cos);
      return;
    case 'vertical':
      out[at] = frame.cos * dx(x, c.segment) + frame.sin * dy(x, c.segment);
      if (grad) segmentGrad(grad, 0, c.segment, frame.cos, frame.sin);
      return;
    case 'length':
      out[at] = lengthOf(x, c.segment, frame, grad, 0, 1) - c.length;
      return;
    case 'coincident': {
      const { projection, count } = space;
      const [a, b] = c.anchors;
      for (let k = 0; k < 2; k++) {
        const [u, v] = [2 * a + k, 2 * b + k];
        out[at + k] = projected(x, count, v, projection) - projected(x, count, u, projection);
        if (grad) {
          grad(k, u, -coordinateScale(projection, count, u));
          grad(k, v, coordinateScale(projection, count, v));
        }
      }
      return;
    }
    case 'equalLength':
      out[at] = lengthOf(x, c.segments[0], frame, grad, 0, 1) - lengthOf(x, c.segments[1], frame, grad, 0, -1);
      return;
    case 'parallel':
      out[at] = angleRow(x, c.segments, true, grad, 0);
      return;
    case 'perpendicular':
      out[at] = angleRow(x, c.segments, false, grad, 0);
  }
}
