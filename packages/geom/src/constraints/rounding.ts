/**
 * How far storing a path as float32 can have moved the coordinates a
 * constraint reads, which its residual is then not held to.
 */

import type { UnsatisfiedConstraintsOptions } from './check';
import { FLOAT32_EPSILON, type ConstraintPoint } from './points';
import { scaleAlong, type ConstraintProjections } from './projection';
import { constraintAnchors, type PathConstraint } from './types';

type At = { x: number; y: number } | undefined;

const along = (p: At, k: number) => (p ? (k === 0 ? p.x : p.y) : 0);

type HandleSide = 'inHandle' | 'outHandle';

function handleCoordinate(points: readonly ConstraintPoint[], v: number) {
  const offset = v - 2 * points.length;
  const anchor = Math.floor(offset / 4);
  const side: HandleSide = offset % 4 < 2 ? 'inHandle' : 'outHandle';
  return { anchor, side };
}

/** Sum residual derivatives in the coordinates the path stores. */
export function addStoredDerivative(points: readonly ConstraintPoint[], row: Map<number, number>, v: number, d: number): void {
  const add = (coordinate: number, value: number) => row.set(coordinate, (row.get(coordinate) ?? 0) + value);
  if (v >= 2 * points.length) {
    const { anchor, side } = handleCoordinate(points, v);
    if (!points[anchor][side]) return;
    add(2 * anchor + v % 2, -d);
  }
  add(v, d);
}

const halfUlp = (offset: number) => 2 ** Math.max(-150, Math.floor(Math.log2(Math.abs(offset))) - 24);

/** Whether the two offsets can differ by storage rounding alone. */
export function sameHandleOffset(p: ConstraintPoint, r: ConstraintPoint, side: HandleSide, from: At, oldFrom: At): boolean {
  const h = p[side];
  const g = r[side];
  if (!h || !g) return h === g;
  return [0, 1].every((k) => {
    const [a, b, c, d] = [along(p, k), along(h, k), along(r, k), along(g, k)];
    const [o, q] = [along(from, k), along(oldFrom, k)];
    return Math.abs((b - a) - (d - c)) <= halfUlp(a - o) + halfUlp(b - o) + halfUlp(c - q) + halfUlp(d - q) + 1e-12;
  });
}

/** The most rounding stored coordinate `v` of `x` can hold, for one constraint. */
type Rounding = (v: number) => number;

/**
 * For each constraint, how far each stored coordinate can sit from what
 * was meant, given where its path measures from. An anchor's coordinates round
 * once where they are stored now. One the constraint's other anchors moved
 * with, by one translation off their references, brings along the rounding it
 * had there: moving a path keeps what its anchors are to each other.
 */
export function storedRounding(
  points: readonly ConstraintPoint[],
  { reference, referenceFrom, storedFrom }: UnsatisfiedConstraintsOptions,
): (c: PathConstraint, maps: ConstraintProjections | undefined) => Rounding {
  const n = points.length;
  const together = (c: PathConstraint, maps: ConstraintProjections | undefined): boolean => {
    if (!reference || !referenceFrom) return false;
    const anchors = constraintAnchors(c);
    if (anchors.some((a) => !reference[a])) return false;
    const same = (a: number, side: HandleSide) => sameHandleOffset(points[a], reference[a]!, side, storedFrom?.[a], referenceFrom[a]);
    if (c.kind === 'tangent' && !(same(c.anchor, 'inHandle') && same(c.anchor, 'outHandle'))) return false;
    if (c.kind === 'onPath' && !(same(c.segment[0], 'outHandle') && same(c.segment[1], 'inHandle'))) return false;
    return [0, 1].every((k) => {
      const moves = anchors.map((a, slot) => {
        const [now, was] = [along(points[a], k), along(reference[a], k)];
        const map = maps?.[slot];
        const rounds = Math.abs(now - along(storedFrom?.[a], k)) + Math.abs(was - along(referenceFrom[a], k));
        const scale = Math.abs(scaleAlong(map, k));
        return { by: scaleAlong(map, k) * (now - was), slack: scale * rounds * FLOAT32_EPSILON };
      });
      return moves.every((m) => Math.abs(m.by - moves[0].by) <= m.slack + moves[0].slack);
    });
  };
  return (c, maps) => {
    const carried = c.kind !== 'fixed' && together(c, maps);
    return (v) => {
      const { anchor, side } = v >= 2 * n ? handleCoordinate(points, v) : { anchor: v >> 1, side: undefined };
      const k = v % 2;
      const p = points[anchor];
      const r = reference?.[anchor];
      const at = along(side ? p[side] : p, k);
      const was = along(side ? r?.[side] : r, k);
      const from = along(storedFrom?.[anchor], k);
      const oldFrom = along(referenceFrom?.[anchor], k);
      const now = Math.abs(at - from);
      const before = carried && (at !== was || from !== oldFrom) ? Math.abs(was - oldFrom) : 0;
      return ((now + before) * FLOAT32_EPSILON) / 2;
    };
  };
}
