/**
 * Arrays kept per anchor of a path — vertex colors, stroke widths — carried through an edit
 * that `editAnchorSetTracked` reported.
 */

import { forEachSegment, pathCommandCoordCount } from '../commands';
import type { Path, PolygonPath } from '../path';
import { heldBy, type PointOrigin } from './anchorOrigins';
import { pathToAnchors } from './anchors';
import { lerp } from '../scalar';

/** For each anchor of `path`, counted as `countPathAnchors` counts them, the index of its point. */
export function anchorPoints(path: PolygonPath): number[] {
  const out: number[] = [];
  forEachSegment(path.commands, path.coords, (cmd, ci) => {
    const count = pathCommandCoordCount(cmd);
    if (count) out.push((ci + count - 2) >> 1);
  }, { x: 0, y: 0 });
  return out;
}

/**
 * `origins`, one per anchor of `after` and naming anchors of `before`, as {@link anchorOriginsOf} counts both, by
 * point of each path instead: what `editAnchorSetTracked` answers. A control point has none.
 */
export function pointOriginsOf(
  before: Path, after: PolygonPath, origins: readonly (PointOrigin | null)[],
): (PointOrigin | null)[] {
  // A rect's four corners are its points.
  const from = before.kind === 'rect' ? [0, 1, 2, 3] : anchorPoints(before);
  const out: (PointOrigin | null)[] = new Array(after.coords.length >> 1).fill(null);
  anchorPoints(after).forEach((point, k) => {
    const o = origins[k];
    if (o) out[point] = { ...o, a: from[o.a]!, b: from[o.b]! };
  });
  return out;
}

/** For each point of `path`, the index of the anchor it ends, as `countPathAnchors` counts
 *  them (one per M, L, C and Q), or -1 for a control point. */
function anchorOfPoint(path: PolygonPath): Int32Array {
  const owner = new Int32Array(path.coords.length >> 1).fill(-1);
  anchorPoints(path).forEach((point, anchor) => { owner[point] = anchor; });
  return owner;
}

/**
 * For each anchor `pathToAnchors` answers for `path`, by flat index, the entries that hold it in an array kept per
 * anchor as `countPathAnchors` counts them: its own, then, where its subpath's closing curve ends on it, that end's. An
 * anchor no command stores, where a drawing command opens a subpath without an `M`, reads the entry of the anchor the
 * pen sat on, or entry 0 before any.
 */
export function anchorEntriesOf(path: PolygonPath): number[][] {
  const owner = anchorOfPoint(path);
  return heldBy(path, pathToAnchors(path)).flat().map(({ point, pen, closing }) => {
    const own = owner[point >= 0 ? point : pen ?? 0] ?? 0;
    return closing === undefined ? [Math.max(own, 0)] : [Math.max(own, 0), owner[closing]];
  });
}

/**
 * Where each anchor of `after` came from, in anchors of `before` as `countPathAnchors` counts
 * them, given the point `origins` `editAnchorSetTracked` answered for the edit: anchor `a`, or
 * for an anchor the edit made, a blend `t` of the way from `a` to `b`, marked `made`. `reversed` marks an
 * anchor whose subpath now runs the other way through it. Null for an anchor with no origin.
 */
export function anchorOriginsOf(
  before: PolygonPath,
  after: PolygonPath,
  origins: readonly (PointOrigin | null)[],
): (PointOrigin | null)[] {
  const wasAnchor = anchorOfPoint(before);
  const out: (PointOrigin | null)[] = [];
  anchorOfPoint(after).forEach((anchor, point) => {
    if (anchor === -1) return;
    const o = origins[point];
    const a = o ? wasAnchor[o.a] ?? -1 : -1;
    if (!o || a === -1) {
      out.push(null);
      return;
    }
    const b = wasAnchor[o.b] ?? -1;
    out.push({
      a, b: b === -1 ? a : b, t: b === -1 ? 0 : o.t,
      ...(o.made ? { made: true as const } : {}), ...(o.reversed ? { reversed: true as const } : {}),
    });
  });
  return out;
}

/**
 * An array kept per anchor of a path, `stride` numbers each — four color channels, say —
 * carried through an edit from `before` to `after`, with `origins` as
 * `editAnchorSetTracked` answered. An anchor the edit kept keeps its numbers; one it
 * made blends those of the anchors it came between. An anchor with no origin reads 0. Anchors
 * are counted as `countPathAnchors` counts them.
 */
export function remapAnchorValues(
  values: ArrayLike<number>,
  stride: number,
  before: PolygonPath,
  after: PolygonPath,
  origins: readonly (PointOrigin | null)[],
): number[] {
  const out: number[] = [];
  for (const o of anchorOriginsOf(before, after, origins)) {
    for (let k = 0; k < stride; k++) {
      const va = o ? values[o.a * stride + k] ?? 0 : 0;
      const vb = o ? values[o.b * stride + k] ?? 0 : 0;
      out.push(o && o.t !== 0 ? lerp(va, vb, o.t) : va);
    }
  }
  return out;
}
