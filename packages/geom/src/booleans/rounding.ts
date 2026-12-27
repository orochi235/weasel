/**
 * How far rounding can have moved an outline from where it belongs, which is
 * how near two outlines must run to be one. Everything here is measured from
 * the outline's own coordinates, never from how far apart the operands lie.
 */

import type { Path } from '../path';
import type { Point } from '../paths/cubicMath';
import { originFor, originOf } from '../paths/pathOrigin';
import type { Seg } from './contourSegments';

/** A distance along each axis. The two differ: a tall edge at x = 10 is known far better in x than in y. */
export interface Spread { x: number; y: number }

/** Half a float32 step, at most, as a share of the coordinate stored. */
const HALF_STEP = 2 ** -24;
/** A shape cut from another has been rounded twice: where the cut fell, and when it was stored. */
const ROUNDINGS = 2;
/** What evaluating a curve or crossing two in doubles can lose, as a share of the largest coordinate. */
export const COMPUTED = 16 * Number.EPSILON;

/** How far one segment's points may lie from where they belong. */
export interface Rounding {
  /** Counting its coordinates as rounded when they were stored, as two outlines drawn apart must be. */
  stored: Spread;
  /** Taking its coordinates as exact, as one outline's are beside each other. */
  computed: Spread;
}

/** The point `path`'s coordinates are rounded about: its origin, or for a rect the one a path of its corners would get. */
export function frameOf(path: Path): Point {
  if (path.kind === 'polygon') return originOf(path);
  const { x, y, width, height } = path;
  return originFor([x, y, x + width, y + height]) ?? { x: 0, y: 0 };
}

/** The rounding of `seg`, whose coordinates were stored measured from `frame`; without one they are exact doubles. */
export function roundingOf(seg: Seg, frame: Point | undefined): Rounding {
  let x = 0, y = 0, sx = 0, sy = 0;
  for (const p of seg) {
    x = Math.max(x, Math.abs(p.x));
    y = Math.max(y, Math.abs(p.y));
    if (!frame) continue;
    sx = Math.max(sx, Math.abs(p.x - frame.x));
    sy = Math.max(sy, Math.abs(p.y - frame.y));
  }
  const computed = { x: COMPUTED * x, y: COMPUTED * y };
  const share = ROUNDINGS * HALF_STEP;
  return { computed, stored: { x: computed.x + share * sx, y: computed.y + share * sy } };
}

export const sum = (a: Spread, b: Spread): Spread => ({ x: a.x + b.x, y: a.y + b.y });

/** Whether points `(dx, dy)` apart can be one point. */
export const samePoint = (dx: number, dy: number, within: Spread): boolean =>
  Math.abs(dx) <= within.x && Math.abs(dy) <= within.y;

/** Whether a line `(dx, dy)` from a point, measured square to the line, can pass through it: how far a box of
 *  `within` reaches that way. */
export const sameLine = (dx: number, dy: number, within: Spread): boolean =>
  dx * dx + dy * dy <= Math.abs(dx) * within.x + Math.abs(dy) * within.y;

/** The area an edge `(dx, dy)` long sweeps when its ends move by `spread`: a region of no more than its edges sweep
 *  together can be rounding alone. */
export const sweptArea = (dx: number, dy: number, spread: Spread): number =>
  Math.abs(dx) * spread.y + Math.abs(dy) * spread.x;
