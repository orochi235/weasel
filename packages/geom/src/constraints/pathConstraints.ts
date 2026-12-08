/**
 * Constraints on a `PolygonPath`: solving them over its anchors, and carrying
 * them through an edit that renumbers the anchors.
 */

import type { PolygonPath } from '../path';
import { anchorPointIndices, type PointOrigin } from '../paths/anchorOrigins';
import { anchorAt, editAnchorSet } from '../paths/anchorEdits';
import { isOneAnchorLoop, pathToAnchors } from '../paths/anchors';
import type { ConstraintPoint } from './points';
import { solveConstraints, type SolveConstraintsOptions, type SolveConstraintsResult } from './solve';
import { constraintSegments, mapConstraintAnchors, type AnchorPair, type PathConstraint } from './types';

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
 * shape, except where a `tangent` turned them.
 */
export function solvePathConstraints(
  path: PolygonPath,
  constraints: readonly PathConstraint[],
  opts: SolveConstraintsOptions = {},
): SolvePathConstraintsResult {
  const points = pathAnchorPoints(path);
  const result = solveConstraints(points, constraints, opts);
  return { ...result, path: withAnchorPoints(path, points, result.points) };
}

/**
 * `path` with its anchors and handles where `to` puts them, given `from`,
 * where they are now: a moved anchor takes exactly the handles its point in
 * `to` has, so one left out is removed. `path` itself when nothing moved.
 */
export function withAnchorPoints(
  path: PolygonPath,
  from: readonly ConstraintPoint[],
  to: readonly ConstraintPoint[],
): PolygonPath {
  const moves = to.flatMap((p, i) => (moved(from[i], p) ? [i] : []));
  if (moves.length === 0) return path;
  const next = editAnchorSet(path, (set) => {
    for (const i of moves) {
      const a = anchorAt(set, i)!;
      const p = to[i];
      a.x = p.x;
      a.y = p.y;
      if (p.inHandle) a.inHandle = { ...p.inHandle };
      else delete a.inHandle;
      if (p.outHandle) a.outHandle = { ...p.outHandle };
      else delete a.outHandle;
    }
  });
  return next ?? path;
}

/**
 * For each anchor of `after`, the anchor of `before` it is: the one whose
 * point `origins` says it was copied from. An anchor the edit made has none,
 * even one that copies its only kept neighbor.
 * `origins` is what `editAnchorSetTracked` answered for the edit.
 */
export function anchorsBefore(
  before: PolygonPath,
  after: PolygonPath,
  origins: readonly (PointOrigin | null)[],
): (number | undefined)[] {
  const anchorOfPoint = new Map<number, number>();
  anchorPointIndices(before).forEach((point, anchor) => {
    if (point >= 0) anchorOfPoint.set(point, anchor);
  });
  return anchorPointIndices(after).map((point) => {
    const o = origins[point];
    if (!o || o.made || (o.t !== 0 && o.a !== o.b)) return undefined;
    return anchorOfPoint.get(o.a);
  });
}

/**
 * `constraints` renumbered for the anchors of a path after an edit, given
 * `wasAnchor` — for each new anchor, the old one it is, as
 * {@link anchorsBefore} answers. A constraint naming an anchor the edit
 * removed is dropped; `from` holds each kept one's index in `constraints`.
 * Where the edit copied an anchor (opening a closed subpath there), a
 * constraint takes the copies that still form a segment of `after`, given,
 * and otherwise the first.
 */
export function remapConstraints(
  constraints: readonly PathConstraint[],
  wasAnchor: readonly (number | undefined)[],
  after?: PolygonPath,
): { constraints: PathConstraint[]; from: number[] } {
  return remapConstraintsJoining(constraints, wasAnchor, after && ((a, b) => segmentBetween(after, a, b) !== null));
}

/** {@link remapConstraints}, with `joins` saying which pairs of new anchors form a segment. */
export function remapConstraintsJoining(
  constraints: readonly PathConstraint[],
  wasAnchor: readonly (number | undefined)[],
  joins: ((a: number, b: number) => boolean) | undefined,
): { constraints: PathConstraint[]; from: number[] } {
  const copies = new Map<number, number[]>();
  wasAnchor.forEach((old, i) => {
    if (old === undefined) return;
    const list = copies.get(old);
    if (list) list.push(i);
    else copies.set(old, [i]);
  });
  const out: PathConstraint[] = [];
  const from: number[] = [];
  constraints.forEach((c, i) => {
    const chosen = new Map<number, number>();
    for (const [a, b] of joins ? constraintSegments(c) : []) {
      const [as, bs] = [copies.get(a) ?? [], copies.get(b) ?? []];
      if (as.length < 2 && bs.length < 2) continue;
      const pair = as.flatMap((na) => bs.map((nb) => [na, nb] as const)).find(([na, nb]) => joins?.(na, nb));
      if (!pair) continue;
      if (!chosen.has(a)) chosen.set(a, pair[0]);
      if (!chosen.has(b)) chosen.set(b, pair[1]);
    }
    const mapped = mapConstraintAnchors(c, (a) => chosen.get(a) ?? copies.get(a)?.[0]);
    if (!mapped) return;
    out.push(mapped);
    from.push(i);
  });
  return { constraints: out, from };
}

/**
 * The segment of `path` joining anchors `a` and `b`, as the pair in the order
 * the path runs it, or null when no segment joins them. Where two segments
 * join them — a closed subpath of two anchors — the one from `a` to `b`. A
 * one-anchor loop with a handle joins its anchor to itself.
 */
export function segmentBetween(path: PolygonPath, a: number, b: number): AnchorPair | null {
  const { anchors, closed } = pathToAnchors(path);
  let base = 0;
  for (let s = 0; s < anchors.length; s++) {
    const n = anchors[s].length;
    const next = (i: number) => (i + 1 < n ? i + 1 : closed[s] && (n > 1 || isOneAnchorLoop(anchors[s], true)) ? 0 : -1);
    for (const [p, q] of [[a, b], [b, a]] as const) {
      const i = p - base;
      if (i >= 0 && i < n && next(i) >= 0 && base + next(i) === q) return [p, q];
    }
    base += n;
  }
  return null;
}

