import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { Guide, SpacingGap } from '../guides/types';

type Axis = 'x' | 'y';

const EPS = 1e-6;
const lo = (b: Bounds, a: Axis): number => (a === 'x' ? b.x : b.y);
const hi = (b: Bounds, a: Axis): number => (a === 'x' ? b.x + b.width : b.y + b.height);
const mid = (b: Bounds, a: Axis): number => (lo(b, a) + hi(b, a)) / 2;
const cross = (a: Axis): Axis => (a === 'x' ? 'y' : 'x');

/** The distances `measureDistances` found, ready for `createGuidesLayer`:
 *  `gaps` as its `getGaps`, `leaders` as its `getGuides`. */
export interface DistanceReadout {
  /** One measured distance per gap, labeled with its length when drawn. */
  gaps: SpacingGap[];
  /** Where a gap runs past the target, the line from the gap's end along the
   *  target's edge to the target, so the number reads as reaching it. */
  leaders: Guide[];
}

/**
 * The distances between two boxes, on each axis where they separate: for
 * `from` left of `to`, the gap from `from`'s right edge to `to`'s left. A gap
 * is drawn through the range the boxes share on the other axis, or through
 * `from`'s center when they share none, with a leader to `to`. When one box
 * holds the other on an axis and they overlap on the other, the inner box's
 * distances to the outer's two edges on that axis instead, drawn through the
 * range the boxes share; a box with no extent on the other axis (a line)
 * overlaps one whose range holds it, and is drawn through at its own
 * coordinate. Boxes with extent that only touch along an edge do not overlap.
 * An axis where the boxes partly overlap, or meet flush, has no distance.
 */
export function measureDistances(from: Bounds, to: Bounds): DistanceReadout {
  const out: DistanceReadout = { gaps: [], leaders: [] };
  for (const axis of ['x', 'y'] as const) measureAxis(from, to, axis, out);
  return out;
}

function measureAxis(from: Bounds, to: Bounds, axis: Axis, out: DistanceReadout): void {
  const c = cross(axis);
  const sharedMin = Math.max(lo(from, c), lo(to, c));
  const sharedMax = Math.min(hi(from, c), hi(to, c));
  const shares = sharedMax - sharedMin > EPS;
  const push = (min: number, max: number, at: number): void => {
    if (max - min > EPS) out.gaps.push({ axis, min, max, at });
  };

  const before = hi(from, axis) <= lo(to, axis) + EPS;
  const after = hi(to, axis) <= lo(from, axis) + EPS;
  if (before || after) {
    const [min, max] = before ? [hi(from, axis), lo(to, axis)] : [hi(to, axis), lo(from, axis)];
    if (max - min <= EPS) return;
    const at = shares ? (sharedMin + sharedMax) / 2 : mid(from, c);
    push(min, max, at);
    // A box with no extent across shares nothing, yet its gap can still meet the other box.
    const span = shares ? null : at < lo(to, c) ? { min: at, max: lo(to, c) } : at > hi(to, c) ? { min: hi(to, c), max: at } : null;
    if (span) out.leaders.push({ id: `distance:${axis}`, axis, offset: before ? lo(to, axis) : hi(to, axis), span });
    return;
  }
  // A box with no extent across shares no length with the other, yet it lies across it when inside its range.
  const flat = (b: Bounds, other: Bounds): boolean =>
    hi(b, c) - lo(b, c) <= EPS && lo(b, c) >= lo(other, c) - EPS && hi(b, c) <= hi(other, c) + EPS;
  if (!shares && !flat(from, to) && !flat(to, from)) return;
  const [inner, outer] = lo(from, axis) >= lo(to, axis) - EPS && hi(from, axis) <= hi(to, axis) + EPS
    ? [from, to]
    : lo(to, axis) >= lo(from, axis) - EPS && hi(to, axis) <= hi(from, axis) + EPS
      ? [to, from]
      : [null, null];
  if (inner === null || outer === null) return;
  const at = (sharedMin + sharedMax) / 2;
  push(lo(outer, axis), lo(inner, axis), at);
  push(hi(inner, axis), hi(outer, axis), at);
}
