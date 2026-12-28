/**
 * How far storing a path as float32 can have moved the coordinates a
 * constraint reads, which its residual is then not held to.
 */

import type { UnsatisfiedConstraintsOptions } from './check';
import { FLOAT32_EPSILON, type ConstraintPoint } from './points';
import { project, type ConstraintProjections } from './projection';
import { constraintAnchors, type PathConstraint } from './types';

type At = { x: number; y: number } | undefined;

const along = (p: At, k: number) => (p ? (k === 0 ? p.x : p.y) : 0);

/** The most rounding stored coordinate `v` of `x` can hold, for one constraint. */
type Rounding = (v: number) => number;

/**
 * For each constraint, how far each packed coordinate in `x` can sit from what
 * was meant, given where its path measures from. An anchor's coordinates round
 * once where they are stored now. One the constraint's other anchors moved
 * with, by one translation off their references, brings along the rounding it
 * had there: moving a path keeps what its anchors are to each other.
 */
export function storedRounding(
  points: readonly ConstraintPoint[],
  x: ArrayLike<number>,
  { reference, referenceFrom, storedFrom }: UnsatisfiedConstraintsOptions,
): (c: PathConstraint, maps: ConstraintProjections | undefined) => Rounding {
  const n = points.length;
  // An anchor's own coordinate, or a handle's: the anchor's and the handle's, each stored, their difference read.
  const size = (at: number, offset: number | undefined, from: number) =>
    Math.abs(at - from) + (offset === undefined ? 0 : Math.abs(at + offset - from));
  const together = (c: PathConstraint, maps: ConstraintProjections | undefined): boolean => {
    if (!reference || !referenceFrom) return false;
    const anchors = constraintAnchors(c);
    if (anchors.some((a) => !reference[a])) return false;
    return [0, 1].every((k) => {
      const moves = anchors.map((a, slot) => {
        const [now, was] = [along(points[a], k), along(reference[a], k)];
        const map = maps?.[slot];
        const rounds = Math.abs(now - along(storedFrom?.[a], k)) + Math.abs(was - along(referenceFrom[a], k));
        const scale = Math.abs(project(map, k, 1) - project(map, k, 0));
        return { by: project(map, k, now) - project(map, k, was), slack: scale * rounds * FLOAT32_EPSILON };
      });
      return moves.every((m) => Math.abs(m.by - moves[0].by) <= m.slack + moves[0].slack);
    });
  };
  return (c, maps) => {
    const carried = c.kind !== 'fixed' && together(c, maps);
    return (v) => {
      const handle = v >= 2 * n;
      const [a, k] = [handle ? Math.floor((v - 2 * n) / 4) : v >> 1, v % 2];
      const offset = handle ? x[v] : undefined;
      const now = size(x[2 * a + k], offset, along(storedFrom?.[a], k));
      const was = along(reference?.[a], k);
      const before = carried && was !== x[2 * a + k] ? size(was, offset, along(referenceFrom?.[a], k)) : 0;
      return ((now + before) * FLOAT32_EPSILON) / 2;
    };
  };
}
