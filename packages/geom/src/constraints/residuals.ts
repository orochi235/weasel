/**
 * Each constraint as residual rows: numbers that are all zero exactly when it
 * holds. Every row is in the path's units, so one tolerance reads them all.
 * Each row's derivatives are analytic, handed out one nonzero at a time.
 */

import { nearestOnCubic } from '../nearest';
import { project, scaleAlong, type ConstraintProjections } from './projection';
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
  /** The maps the constraint reads its anchors through. */
  maps?: ConstraintProjections;
}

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

/** The cubic from anchor `a` to anchor `b`, by `a`'s out handle and `b`'s in handle: [x0, y0, … x3, y3], each end
 *  through the map of its slot, 1 and 2 of an `onPath`. */
function segmentCubic(x: ArrayLike<number>, count: number, [a, b]: AnchorPair, maps: ConstraintProjections | undefined): number[] {
  const out = handleAt(count, a) + 2;
  const inn = handleAt(count, b);
  const at = (anchor: number, slot: number, k: number) => project(maps?.[slot], k, x[2 * anchor + k]);
  // A handle is an offset, so its map's translation cancels.
  const handle = (anchor: number, slot: number, from: number, k: number) =>
    at(anchor, slot, k) + x[from + k] * scaleAlong(maps?.[slot], k);
  return [
    at(a, 1, 0), at(a, 1, 1),
    handle(a, 1, out, 0), handle(a, 1, out, 1),
    handle(b, 2, inn, 0), handle(b, 2, inn, 1),
    at(b, 2, 0), at(b, 2, 1),
  ];
}

/** The parameter of the point on `c`'s segment nearest its anchor, in the link's frame. */
export function nearestParam(
  c: PathConstraint & { kind: 'onPath' }, x: ArrayLike<number>, count: number, maps?: ConstraintProjections,
): number {
  const q = segmentCubic(x, count, c.segment, maps);
  const [px, py] = [project(maps?.[0], 0, x[2 * c.anchor]), project(maps?.[0], 1, x[2 * c.anchor + 1])];
  return nearestOnCubic(px, py, q[0], q[1], q[2], q[3], q[4], q[5], q[6], q[7]).t;
}

/** The anchor less the point at parameter `x[param]` on the segment, as two rows. */
function onPathRows(
  c: PathConstraint & { kind: 'onPath' },
  x: ArrayLike<number>,
  { count, maps }: ResidualSpace,
  out: Float64Array,
  at: number,
  grad: Grad | undefined,
  param: number,
): void {
  const t = x[param];
  const q = segmentCubic(x, count, c.segment, maps);
  const w = bernstein(t);
  for (let k = 0; k < 2; k++) {
    out[at + k] = project(maps?.[0], k, x[2 * c.anchor + k]) - cubicAt(q, w, k);
  }
  if (!grad) return;
  onPathGradient(c, count, maps, w, grad);
  const speed = paramSpeed(q, t);
  for (let k = 0; k < 2; k++) grad(k, param, -speed[k]);
}

type OnPath = PathConstraint & { kind: 'onPath' };

function onPathGradient(
  c: OnPath, count: number, maps: ConstraintProjections | undefined, w: readonly number[], grad: Grad,
): void {
  const put = (slot: number, k: number, v: number, d: number) => grad(k, v + k, d * scaleAlong(maps?.[slot], k));
  const [a, b] = c.segment;
  for (let k = 0; k < 2; k++) {
    put(0, k, 2 * c.anchor, 1);
    put(1, k, 2 * a, -(w[0] + w[1]));
    put(2, k, 2 * b, -(w[2] + w[3]));
    put(1, k, handleAt(count, a) + 2, -w[1]);
    put(2, k, handleAt(count, b), -w[2]);
  }
}

/** The residual's Bernstein controls and each control's derivatives in solve coordinates. */
export function onPathControls(
  c: OnPath, x: ArrayLike<number>, { count, maps }: ResidualSpace, derivative: (control: number, ...d: Parameters<Grad>) => void,
): number[][] {
  const q = segmentCubic(x, count, c.segment, maps);
  for (let j = 0; j < 4; j++) {
    onPathGradient(c, count, maps, [0, 1, 2, 3].map((i) => Number(i === j)), (row, v, d) => derivative(j, row, v, d));
  }
  return [0, 1].map((k) => {
    const anchor = project(maps?.[0], k, x[2 * c.anchor + k]);
    return [0, 1, 2, 3].map((j) => anchor - q[2 * j + k]);
  });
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

export const isDegenerateAngle = (scale: number): boolean => scale < 1e-9;

/**
 * The angle between anchor `i`'s in handle and its out handle turned round,
 * times the geometric mean of their lengths, both as `map` reads them: zero
 * exactly when they point apart along one line. Zero when either has no
 * length. The handles are offsets, so the map's translation cancels; each axis
 * is scaled on its own, since a map scaling the axes apart turns them too.
 */
function tangentRow(x: ArrayLike<number>, count: number, i: number, grad: Grad | undefined, map?: ConstraintProjections[number]): number {
  const h = handleAt(count, i);
  const [sx, sy] = [scaleAlong(map, 0), scaleAlong(map, 1)];
  const px = x[h] * sx;
  const py = x[h + 1] * sy;
  const qx = x[h + 2] * sx;
  const qy = x[h + 3] * sy;
  const pp = px * px + py * py;
  const qq = qx * qx + qy * qy;
  const scale = Math.sqrt(Math.sqrt(pp) * Math.sqrt(qq));
  if (isDegenerateAngle(scale)) return 0;
  const theta = Math.atan2(-(px * qy - py * qx), -(px * qx + py * qy));
  if (grad) {
    // r = θ L: ∂θ/∂p = (py, -px) / |p|², ∂θ/∂q = (-qy, qx) / |q|², ∂L = (L / 2) (p / |p|², q / |q|²).
    const k = theta / 2;
    // Each derivative by a view coordinate, chained back to the world one through its axis's scale.
    grad(0, h, sx * scale * (py / pp + (k * px) / pp));
    grad(0, h + 1, sy * scale * (-px / pp + (k * py) / pp));
    grad(0, h + 2, sx * scale * (-qy / qq + (k * qx) / qq));
    grad(0, h + 3, sy * scale * (qx / qq + (k * qy) / qq));
  }
  return theta * scale;
}

/** A segment a constraint measures: its anchors, and the maps they are read through. */
interface Measured {
  pair: AnchorPair;
  from: ConstraintProjections[number];
  to: ConstraintProjections[number];
}

/** `pair`, whose first anchor is the constraint's `slot`th. */
const measured = (pair: AnchorPair, maps: ConstraintProjections | undefined, slot = 0): Measured =>
  ({ pair, from: maps?.[slot], to: maps?.[slot + 1] });

/** Segment `s`'s extent along x (`k` 0) or y (1), in the constraint's frame. */
const extent = (x: ArrayLike<number>, { pair: [a, b], from, to }: Measured, k: number) =>
  project(to, k, x[2 * b + k]) - project(from, k, x[2 * a + k]);

/** `(gx, gy)`, a row's derivative by segment `s`'s vector, spread onto its two ends. */
function segmentGrad(grad: Grad, row: number, { pair: [a, b], from, to }: Measured, gx: number, gy: number): void {
  grad(row, 2 * b, gx * scaleAlong(to, 0));
  grad(row, 2 * b + 1, gy * scaleAlong(to, 1));
  grad(row, 2 * a, -gx * scaleAlong(from, 0));
  grad(row, 2 * a + 1, -gy * scaleAlong(from, 1));
}

/**
 * Segment `s`'s length, its derivative handed to `grad` times `sign`. A segment
 * with no length has no direction: any unit vector is a gradient of the length
 * there, so it takes the one halfway between `frame`'s axes, which a
 * `horizontal` or `vertical` on the segment can still turn as the solve opens it.
 */
function lengthOf(
  x: ArrayLike<number>, s: Measured, frame: ConstraintFrame, grad: Grad | undefined, row: number, sign: number,
): number {
  const ux = extent(x, s, 0);
  const uy = extent(x, s, 1);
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
  s: readonly [Measured, Measured],
  cross: boolean,
  grad: Grad | undefined,
  row: number,
): number {
  const ux = extent(x, s[0], 0);
  const uy = extent(x, s[0], 1);
  const vx = extent(x, s[1], 0);
  const vy = extent(x, s[1], 1);
  const uu = ux * ux + uy * uy;
  const vv = vx * vx + vy * vy;
  const scale = Math.sqrt(Math.sqrt(uu) * Math.sqrt(vv));
  if (isDegenerateAngle(scale)) return 0;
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
  const { frame, maps } = space;
  switch (c.kind) {
    case 'fixed': return;
    case 'onPath':
      onPathRows(c, x, space, out, at, grad, param);
      return;
    case 'tangent':
      out[at] = tangentRow(x, space.count, c.anchor, grad, maps?.[0]);
      return;
    case 'horizontal':
    case 'vertical': {
      const s = measured(c.segment, maps);
      const [nx, ny] = c.kind === 'horizontal' ? [-frame.sin, frame.cos] : [frame.cos, frame.sin];
      out[at] = nx * extent(x, s, 0) + ny * extent(x, s, 1);
      if (grad) segmentGrad(grad, 0, s, nx, ny);
      return;
    }
    case 'length':
      out[at] = lengthOf(x, measured(c.segment, maps), frame, grad, 0, 1) - c.length;
      return;
    case 'coincident': {
      const s = measured(c.anchors, maps);
      for (let k = 0; k < 2; k++) out[at + k] = extent(x, s, k);
      if (grad) {
        segmentGrad(grad, 0, s, 1, 0);
        segmentGrad(grad, 1, s, 0, 1);
      }
      return;
    }
    case 'equalLength':
    case 'parallel':
    case 'perpendicular': {
      const pair = [measured(c.segments[0], maps), measured(c.segments[1], maps, 2)] as const;
      out[at] = c.kind === 'equalLength'
        ? lengthOf(x, pair[0], frame, grad, 0, 1) - lengthOf(x, pair[1], frame, grad, 0, -1)
        : angleRow(x, pair, c.kind === 'parallel', grad, 0);
    }
  }
}
