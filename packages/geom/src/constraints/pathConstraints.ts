/**
 * Constraints on a `PolygonPath`: solving them over its anchors, and which
 * anchors and segments an edit kept.
 */

import type { PolygonPath } from '../path';
import { anchorPointIndices, heldBy, type PointOrigin } from '../paths/anchorOrigins';
import { editAnchorSet } from '../paths/anchorEdits';
import { isOneAnchorLoop, pathToAnchors } from '../paths/anchors';
import { orientedMaps, orientOnPath } from './orient';
import type { ConstraintPoint } from './points';
import { solveConstraints, type SolveConstraintsOptions, type SolveConstraintsResult } from './solve';
import type { AnchorPair, PathConstraint } from './types';

/** Every anchor of `path`, by flat index, with the handles it has. */
export function pathAnchorPoints(path: PolygonPath): ConstraintPoint[] {
  return pathToAnchors(path).anchors.flat().map((a) => {
    const p: ConstraintPoint = { x: a.x, y: a.y };
    if (a.inHandle) p.inHandle = { ...a.inHandle };
    if (a.outHandle) p.outHandle = { ...a.outHandle };
    return p;
  });
}

const samePoint = (a: { x: number; y: number } | undefined, b: { x: number; y: number } | undefined) =>
  a === b || (!!a && !!b && a.x === b.x && a.y === b.y);

/** Whether the solve moved anchor `p` to `q` or turned either of its handles. */
const moved = (p: ConstraintPoint, q: ConstraintPoint) =>
  !samePoint(p, q) || !samePoint(p.inHandle, q.inHandle) || !samePoint(p.outHandle, q.outHandle);

/** {@link solveConstraints} over `path`'s anchors, and `path` with them moved. */
export interface SolvePathConstraintsResult extends SolveConstraintsResult {
  /** `path` with each anchor moved where the solve put it, its handles moved with it; `path` itself when none moved. */
  path: PolygonPath;
}

/**
 * Solve `constraints` over the anchors of `path` and write the result back,
 * carrying each moved anchor's handles with it so its curves keep their
 * shape, except where a `tangent` turned them. An `onPath` is solved on the
 * authored curve between its two anchors, before corner treatment and
 * whichever order it names the anchors in;
 * one whose anchors no segment joins is left out of the solve and reported
 * in `unsatisfied`, with `converged` false unless skipped.
 */
export function solvePathConstraints(
  path: PolygonPath,
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions = {},
): SolvePathConstraintsResult {
  const points = pathAnchorPoints(path);
  const next = nextAnchors(path);
  const oriented = constraints.map((c) => orientOnPath(c, next));
  const undrawn = oriented.flatMap((o, i) => (o ? [] : [i]));
  const skipped = new Set(opts.skip);
  const result = solveConstraints(points, oriented.map((o, i) => o?.constraint ?? constraints[i]), {
    float32: true,
    storedFrom: points.map(() => path.origin),
    ...opts,
    skip: [...skipped, ...undrawn],
    ...(opts.projections ? { projections: oriented.map((o, i) => orientedMaps(opts.projections?.[i], !!o?.swapped)) } : {}),
  });
  const unsatisfied = [...new Set([...result.unsatisfied, ...undrawn])].sort((a, b) => a - b);
  return {
    ...result,
    unsatisfied,
    converged: result.converged && undrawn.every((i) => skipped.has(i)),
    path: withAnchorPoints(path, points, result.points),
  };
}

/**
 * `path` with its anchors and handles where `to` puts them, given `from`,
 * where they are now: a moved anchor takes exactly the handles its point in
 * `to` has, so one left out is removed, except where the segment's other
 * handle remains. A stored cubic always has two controls, so then the one
 * left out is stored as a control on its anchor and reads back as a handle
 * of no length. Throws RangeError for a handle on an unused side of an open
 * endpoint. `path` itself when nothing moved.
 */
export function withAnchorPoints(
  path: PolygonPath,
  from: readonly ConstraintPoint[],
  to: readonly ConstraintPoint[],
): PolygonPath {
  const moves = new Set(to.flatMap((p, i) => (moved(from[i], p) ? [i] : [])));
  if (moves.size === 0) return path;
  const next = editAnchorSet(path, (set) => {
    let i = -1;
    set.anchors.forEach((sub, s) => sub.forEach((a, at) => {
      i++;
      if (!moves.has(i)) return;
      const p = to[i];
      if (!set.closed[s]) {
        if (at === 0 && p.inHandle) throw new RangeError(`Anchor ${i} has no incoming segment for its in handle`);
        if (at === sub.length - 1 && p.outHandle) throw new RangeError(`Anchor ${i} has no outgoing segment for its out handle`);
      }
      a.x = p.x;
      a.y = p.y;
      if (p.inHandle) a.inHandle = { ...p.inHandle };
      else delete a.inHandle;
      if (p.outHandle) a.outHandle = { ...p.outHandle };
      else delete a.outHandle;
    }));
    if (to.length > i + 1) throw new RangeError(`Path has no anchor ${i + 1}`);
  });
  return next ?? path;
}

/**
 * For each anchor of `after`, the anchor of `before` it is: the one whose
 * point `origins` says it was copied from, either of the two a closed curve
 * written out to its start stores for its first. An anchor the edit made has none,
 * even one that copies its only kept neighbor.
 * `origins` is what `editAnchorSetTracked` answered for the edit.
 */
export function anchorsBefore(
  before: PolygonPath,
  after: PolygonPath,
  origins: readonly (PointOrigin | null)[],
): (number | undefined)[] {
  const anchorOfPoint = new Map<number, number>();
  heldBy(before, pathToAnchors(before)).flat().forEach(({ point, closing }, anchor) => {
    if (point >= 0) anchorOfPoint.set(point, anchor);
    if (closing !== undefined) anchorOfPoint.set(closing, anchor);
  });
  return anchorPointIndices(after).map((point) => {
    const o = origins[point];
    if (o?.implicitAnchor !== undefined) return o.implicitAnchor;
    if (!o || o.made || (o.t !== 0 && o.a !== o.b)) return undefined;
    return anchorOfPoint.get(o.a);
  });
}

/** For each anchor of `path`, by flat index, the one the path runs to next, or -1 where it ends. */
export function nextAnchors(path: PolygonPath): number[] {
  const { anchors, closed } = pathToAnchors(path);
  const out: number[] = [];
  anchors.forEach((sub, s) => {
    const base = out.length;
    const wraps = closed[s] && (sub.length > 1 || isOneAnchorLoop(sub, true));
    sub.forEach((_, i) => out.push(i + 1 < sub.length ? base + i + 1 : wraps ? base : -1));
  });
  return out;
}

/** {@link nextAnchors} of every path, their anchors numbered one path after another, so an anchor's next is only ever on its own path. */
export function nextAnchorsOver(paths: readonly PolygonPath[]): number[] {
  let base = 0;
  return paths.flatMap((path) => {
    const from = base;
    const own = nextAnchors(path);
    base += own.length;
    return own.map((n) => (n < 0 ? -1 : from + n));
  });
}

/**
 * The segment of `path` joining anchors `a` and `b`, as the pair in the order
 * the path runs it, or null when no segment joins them. Where two segments
 * join them — a closed subpath of two anchors — the one from `a` to `b`. A
 * one-anchor loop with a handle joins its anchor to itself. An index `path`
 * has no anchor at joins nothing.
 */
export function segmentBetween(path: PolygonPath, a: number, b: number): AnchorPair | null {
  const next = nextAnchors(path);
  // -1 is where a path ends, not an anchor: an index the path lacks joins nothing.
  const own = (i: number) => Number.isInteger(i) && i >= 0 && i < next.length;
  if (!own(a) || !own(b)) return null;
  return next[a] === b ? [a, b] : next[b] === a ? [b, a] : null;
}
