/**
 * How far storing a path as float32 can have moved the coordinates a
 * constraint reads, which its residual is then not held to.
 */

import type { UnsatisfiedConstraintsOptions } from './check';
import { FLOAT32_EPSILON, type ConstraintPoint } from './points';
import { referenceSlots } from './referenceSlots';
import { project, scaleAlong, type ConstraintProjections } from './projection';
import { constraintAnchors, segmentSlots, type PathConstraint } from './types';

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
    if (a === c && o === q) {
      return Math.abs(b - d) <= Number.EPSILON * Math.max(Math.abs(b), Math.abs(d), Math.abs(o));
    }
    return Math.abs((b - a) - (d - c)) <= halfUlp(a - o) + halfUlp(b - o) + halfUlp(c - q) + halfUlp(d - q) + 1e-12;
  });
}

/** The most rounding stored coordinate `v` of `x` can hold, for one constraint. */
type Rounding = (v: number) => number;

/** How far each stored coordinate can sit from what was meant. */
export function storedRounding(
  points: readonly ConstraintPoint[], storedFrom: UnsatisfiedConstraintsOptions['storedFrom'],
): Rounding {
  const n = points.length;
  return (v) => {
    const { anchor, side } = v >= 2 * n ? handleCoordinate(points, v) : { anchor: v >> 1, side: undefined };
    const k = v % 2;
    const p = points[anchor];
    const at = along(side ? p[side] : p, k);
    const from = along(storedFrom?.[anchor], k);
    return Math.abs(at - from) * FLOAT32_EPSILON / 2;
  };
}

/** Whether a constraint's measured geometry moved together from its reference. */
export function movedTogether(
  points: readonly ConstraintPoint[],
  { reference, referenceFrom, storedFrom }: UnsatisfiedConstraintsOptions,
): (c: PathConstraint, maps: ConstraintProjections | undefined) => boolean {
  return (c: PathConstraint, maps: ConstraintProjections | undefined): boolean => {
    if (c.kind === 'fixed' || !reference || !referenceFrom) return false;
    const anchors = constraintAnchors(c);
    const slots = referenceSlots(c);
    if (slots?.ambiguous) return false;
    const source = (a: number) => slots?.byAnchor.get(a) ?? a;
    if (anchors.some((a) => !reference[source(a)])) return false;
    const same = (a: number, side: HandleSide) =>
      sameHandleOffset(points[a], reference[source(a)]!, side, storedFrom?.[a], referenceFrom[source(a)]);
    if (c.kind === 'tangent' && !(same(c.anchor, 'inHandle') && same(c.anchor, 'outHandle'))) return false;
    if (c.kind === 'onPath' && !(same(c.segment[0], 'outHandle') && same(c.segment[1], 'inHandle'))) return false;
    return [0, 1].every((k) => {
      const moves = anchors.map((a, slot) => {
        const [now, was] = [along(points[a], k), along(reference[source(a)], k)];
        const map = maps?.[slot];
        const rounds = Math.abs(now - along(storedFrom?.[a], k)) + Math.abs(was - along(referenceFrom[source(a)], k));
        const scale = Math.abs(scaleAlong(map, k));
        return { by: scaleAlong(map, k) * (now - was), slack: scale * rounds * FLOAT32_EPSILON };
      });
      return moves.every((m) => Math.abs(m.by - moves[0].by) <= m.slack + moves[0].slack);
    });
  };
}

/** Rounding allowed in the direction that brings the length residual closer to zero. */
export function lengthRounding(
  c: PathConstraint, points: readonly ConstraintPoint[],
  maps: ConstraintProjections | undefined, rounding: Rounding, residual: number, linear: number,
): number {
  const bounds = segmentSlots(c).map(({ segment: [a, b], slot }) => {
    const first = maps?.[slot], second = maps?.[slot + 1];
    const dimensions = ([0, 1] as const).map((k) => {
      const extent = Math.abs(project(second, k, along(points[b], k)) - project(first, k, along(points[a], k)));
      const m = scaleAlong(first, k), n = scaleAlong(second, k);
      const slack = a === b ? Math.abs(n - m) * rounding(2 * a + k)
        : Math.abs(m) * rounding(2 * a + k) + Math.abs(n) * rounding(2 * b + k);
      return { extent, slack };
    });
    const len = Math.hypot(...dimensions.map(({ extent }) => extent));
    const lo = Math.hypot(...dimensions.map(({ extent, slack }) => Math.max(0, extent - slack)));
    const hi = Math.hypot(...dimensions.map(({ extent, slack }) => extent + slack));
    const radius = Math.hypot(...dimensions.map(({ slack }) => slack));
    const curvature = len > radius ? radius ** 2 / (2 * (len - radius)) : Infinity;
    return { shorter: len - lo, longer: hi - len, curvature };
  });
  const [first, second] = bounds;
  if (!second) return residual >= 0 ? first.shorter : first.longer;
  return residual >= 0
    ? Math.min(first.shorter + second.longer, linear + second.curvature)
    : Math.min(first.longer + second.shorter, linear + first.curvature);
}
