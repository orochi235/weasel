/**
 * Pure anchor-set edits on the model `pathToAnchors` produces: subpath-major
 * `PenAnchor[][]` plus a parallel `closed: boolean[]`. Every function here
 * mutates that structure in place; callers decode with `pathToAnchors`,
 * apply, and re-encode with `anchorsToPath` (see {@link editAnchorSet}).
 *
 * Callers address anchors by flat index — the sequential position in walk
 * order across all subpaths, which is what `enumerateAnchors` reports.
 * {@link locateAnchor} and {@link flatAnchorIndex} convert to and from the
 * `(sub, idx)` pair.
 *
 * The two orders agree because `pathToAnchors` and `enumerateAnchors`
 * walk the same command stream and emit one anchor per M/L/C/Q, less the
 * end of a closing curve that lands on its subpath's first point.
 * `countPathAnchors`, which sizes the renderer's per-anchor arrays, counts
 * that end too and so can be one higher per closed subpath.
 */

import type { PolygonPath } from '../path';
import { withinPxRadius, type Scale2 } from '../pxExtent';
import {
  isAnchorSmooth,
  isStraightSegment,
  nearestSegmentT,
  segmentEnds,
  type PenAnchor,
} from './anchors';
import { copyOf } from './anchorCopies';
import { editAnchorSetTracked } from './anchorOrigins';
import { cubicPointAt, splitCubicPoints, type Point } from './cubicMath';
import { fitCubicThroughDeletion } from './spanFit';
import { lerp } from '../scalar';
import type { Rect } from '../box';

/** Subpath-major anchor model — the decoded form of a `PolygonPath`. */
export interface AnchorSet {
  anchors: PenAnchor[][];
  closed: boolean[];
  /** Origin of the path whose Float32 offsets the edit will re-encode. */
  origin?: Readonly<Point>;
}

/** A world-space rectangle, as produced by a drag-rect gesture. */
export type AnchorRect = Rect;

/** Total anchors across every subpath. */
export function anchorCount(set: AnchorSet): number {
  let n = 0;
  for (const sub of set.anchors) n += sub.length;
  return n;
}

/** Flat index → `(sub, idx)`. Returns null when out of range or not a whole number. */
export function locateAnchor(
  set: AnchorSet,
  flatIndex: number,
): { sub: number; idx: number } | null {
  if (!Number.isInteger(flatIndex) || flatIndex < 0) return null;
  let remaining = flatIndex;
  for (let sub = 0; sub < set.anchors.length; sub++) {
    const len = set.anchors[sub].length;
    if (remaining < len) return { sub, idx: remaining };
    remaining -= len;
  }
  return null;
}

/** `(sub, idx)` → flat index. Returns -1 when out of range or not whole numbers. */
export function flatAnchorIndex(set: AnchorSet, sub: number, idx: number): number {
  if (!Number.isInteger(sub) || sub < 0 || sub >= set.anchors.length) return -1;
  if (!Number.isInteger(idx) || idx < 0 || idx >= set.anchors[sub].length) return -1;
  let base = 0;
  for (let s = 0; s < sub; s++) base += set.anchors[s].length;
  return base + idx;
}

/** Resolve a flat index to the anchor itself. Null when out of range. */
export function anchorAt(set: AnchorSet, flatIndex: number): PenAnchor | null {
  const loc = locateAnchor(set, flatIndex);
  if (!loc) return null;
  return set.anchors[loc.sub][loc.idx] ?? null;
}

/**
 * Decode `path`, hand the mutable anchor set to `edit`, and re-encode.
 * Returns null when `edit` returns `false` (it changed nothing), so callers
 * can skip a no-op commit.
 */
export function editAnchorSet(
  path: PolygonPath,
  edit: (set: AnchorSet) => boolean | void,
): PolygonPath | null {
  return editAnchorSetTracked(path, edit)?.path ?? null;
}

/** Translate an anchor and both of its handles by `(dx, dy)`. */
export function translateAnchorBy(
  set: AnchorSet,
  flatIndex: number,
  dx: number,
  dy: number,
): boolean {
  const a = anchorAt(set, flatIndex);
  if (!a) return false;
  a.x += dx;
  a.y += dy;
  if (a.inHandle) {
    a.inHandle.x += dx;
    a.inHandle.y += dy;
  }
  if (a.outHandle) {
    a.outHandle.x += dx;
    a.outHandle.y += dy;
  }
  return true;
}

/**
 * Move one control handle to an absolute world position. When the anchor was
 * smooth (handles collinear through the anchor) and `breakSmoothness` is
 * false, the opposite handle is mirrored so the curve stays smooth. A handle
 * sent exactly where it already is stays put and leaves its opposite alone,
 * as {@link moveHandlesSymmetric} does.
 */
export function moveHandleTo(
  set: AnchorSet,
  flatIndex: number,
  side: 'in' | 'out',
  toX: number,
  toY: number,
  breakSmoothness: boolean,
): boolean {
  const a = anchorAt(set, flatIndex);
  if (!a) return false;
  const current = side === 'out' ? a.outHandle : a.inHandle;
  if (current && current.x === toX && current.y === toY) return true;
  const wasSmooth = isAnchorSmooth(a);
  const target = { x: toX, y: toY };
  if (side === 'out') a.outHandle = target;
  else a.inHandle = target;
  const oppositeSide = side === 'out' ? 'in' : 'out';
  const opposite = oppositeSide === 'in' ? a.inHandle : a.outHandle;
  if (!breakSmoothness && wasSmooth && opposite) {
    const mirrored = { x: 2 * a.x - target.x, y: 2 * a.y - target.y };
    if (oppositeSide === 'in') a.inHandle = mirrored;
    else a.outHandle = mirrored;
  }
  return true;
}

/**
 * Split the segment `(sub, segIdx) → (sub, segIdx + 1)` at parameter `t`,
 * inserting a new anchor there. On a closed subpath `segIdx` may also name
 * the closing segment (`sub.length - 1`); its new anchor is appended.
 *
 * A straight segment stays straight — the new anchor has no handles. A curved
 * one splits by de Casteljau, so the two halves trace the original path.
 *
 * Returns the new anchor's flat index, or -1 when the segment doesn't
 * exist.
 */
export function insertAnchorOnSegment(
  set: AnchorSet,
  args: { sub: number; segIdx: number; t: number },
): number {
  const ends = segmentEnds(set.anchors, set.closed, args.sub, args.segIdx);
  if (!ends) return -1;
  const { a, b } = ends;
  const at = args.segIdx + 1;
  if (isStraightSegment(a, b)) {
    set.anchors[args.sub].splice(at, 0, {
      x: lerp(a.x, b.x, args.t),
      y: lerp(a.y, b.y, args.t),
    });
    return flatAnchorIndex(set, args.sub, at);
  }
  const p0 = a, p1 = a.outHandle ?? a, p2 = b.inHandle ?? b, p3 = b;
  const { left, right } = splitCubicPoints(p0, p1, p2, p3, args.t);
  a.outHandle = { x: left[1].x, y: left[1].y };
  b.inHandle = { x: right[2].x, y: right[2].y };
  set.anchors[args.sub].splice(at, 0, {
    x: left[3].x,
    y: left[3].y,
    inHandle: { x: left[2].x, y: left[2].y },
    outHandle: { x: right[1].x, y: right[1].y },
  });
  return flatAnchorIndex(set, args.sub, at);
}

/** A point on a segment, as {@link segmentAt} reports it. */
export interface SegmentHit {
  sub: number;
  segIdx: number;
  /** Parameter on the segment — what {@link insertAnchorOnSegment} takes. */
  t: number;
  /** The point on the path at `t`, in the set's own space. */
  x: number;
  y: number;
}

/**
 * The segment point under `(x, y)`, when it lies within `tolerancePx` of
 * the path on screen and outside `anchorTolerancePx` of either endpoint.
 * The anchor tolerance defaults to the segment tolerance.
 *
 * `scale` is the view's, so the tolerance holds per axis under
 * non-uniform zoom. The search runs in screen-scaled space: scaling is
 * affine, so the curve's parameterization, and therefore `t`, carries
 * straight back to world space.
 */
export function segmentAt(
  set: AnchorSet,
  x: number,
  y: number,
  opts: { tolerancePx: number; anchorTolerancePx?: number; scale?: Scale2; includeNearEnds?: boolean },
): SegmentHit | null {
  const scale = opts.scale ?? { x: 1, y: 1 };
  const onScreen = (p: { x: number; y: number }) => ({ x: p.x * scale.x, y: p.y * scale.y });
  const screenAnchors = set.anchors.map((sub) => sub.map((a) => ({
    ...onScreen(a),
    ...(a.inHandle ? { inHandle: onScreen(a.inHandle) } : {}),
    ...(a.outHandle ? { outHandle: onScreen(a.outHandle) } : {}),
  })));
  const hit = nearestSegmentT(screenAnchors, x * scale.x, y * scale.y, set.closed);
  if (!hit) return null;
  const ends = segmentEnds(set.anchors, set.closed, hit.sub, hit.segIdx)!;
  const point = pointOnSegment(ends.a, ends.b, hit.t);
  const tol = opts.tolerancePx;
  if (!withinPxRadius(point.x - x, point.y - y, tol, scale)) return null;
  const anchorTol = opts.anchorTolerancePx ?? tol;
  if (!opts.includeNearEnds && (withinPxRadius(x - ends.a.x, y - ends.a.y, anchorTol, scale)
    || withinPxRadius(x - ends.b.x, y - ends.b.y, anchorTol, scale))) return null;
  return { sub: hit.sub, segIdx: hit.segIdx, t: hit.t, x: point.x, y: point.y };
}

function pointOnSegment(a: PenAnchor, b: PenAnchor, t: number): { x: number; y: number } {
  if (isStraightSegment(a, b)) return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
  return cubicPointAt(a, a.outHandle ?? a, b.inHandle ?? b, b, t);
}

/**
 * Delete the anchors at `flatIndexes`. Where a deleted anchor had
 * neighbors on both sides — across the seam too, on a closed subpath — the
 * surviving segment is refitted to the two it replaces (`fitCubicThroughDeletion`)
 * so the path keeps its shape; a gap between two straight segments closes straight.
 *
 * Subpaths the deletion leaves with fewer than two anchors are dropped entirely;
 * a lone point it does not touch stays. If that
 * would leave the path with no subpaths at all, the whole deletion is refused
 * (returns false, `set` untouched): an empty path leaves the node selected
 * and in the scene with nothing on screen and no anchors to grab it by.
 */
export function deleteAnchorsAt(set: AnchorSet, flatIndexes: Iterable<number>): boolean {
  const bySub = new Map<number, number[]>();
  for (const flat of new Set(flatIndexes)) {
    const loc = locateAnchor(set, flat);
    if (!loc) continue;
    const list = bySub.get(loc.sub);
    if (list) list.push(loc.idx);
    else bySub.set(loc.sub, [loc.idx]);
  }
  if (bySub.size === 0) return false;

  // Refuse up front if this would wipe the path out — cheaper and safer
  // than mutating and rolling back.
  let survivors = 0;
  for (let s = 0; s < set.anchors.length; s++) {
    const doomed = bySub.get(s)?.length;
    if (doomed === undefined ? set.anchors[s].length > 0 : set.anchors[s].length - doomed >= 2) survivors++;
  }
  if (survivors === 0) return false;

  for (const [s, indices] of bySub) {
    const sub = set.anchors[s];
    if (!sub) continue;
    // Descending so each splice leaves the not-yet-processed indices valid.
    indices.sort((a, b) => b - a);
    for (const i of indices) {
      const wraps = set.closed[s] && sub.length > 2;
      const prev = wraps ? sub[(i - 1 + sub.length) % sub.length] : sub[i - 1];
      const next = wraps ? sub[(i + 1) % sub.length] : sub[i + 1];
      if (prev && next && !(isStraightSegment(prev, sub[i]) && isStraightSegment(sub[i], next))) {
        const { c1, c2 } = fitCubicThroughDeletion(prev, sub[i], next);
        prev.outHandle = c1;
        next.inHandle = c2;
      } else if (!prev && next) {
        // The new open end keeps no control of the segment that went with the old one.
        delete next.inHandle;
      } else if (prev && !next) {
        delete prev.outHandle;
      }
      sub.splice(i, 1);
    }
  }

  // Drop the subpaths this deletion left degenerate, back to front so indices stay valid.
  for (let s = set.anchors.length - 1; s >= 0; s--) {
    if (bySub.has(s) && set.anchors[s].length < 2) {
      set.anchors.splice(s, 1);
      set.closed.splice(s, 1);
    }
  }
  return true;
}

/**
 * Scissors: open a closed subpath at the given anchor. The anchor list is
 * rotated to start there and a second anchor at the same point ends it, so
 * every segment survives and the two ends can be pulled apart. No-ops on an
 * already-open subpath — there's nothing to cut.
 */
export function openSubpathAt(set: AnchorSet, flatIndex: number): boolean {
  const loc = locateAnchor(set, flatIndex);
  if (!loc) return false;
  if (!set.closed[loc.sub]) return false;
  const sub = set.anchors[loc.sub];
  if (!sub) return false;
  const cut = sub[loc.idx];
  const { inHandle, ...rest } = cut;
  const start: PenAnchor = copyOf(rest, cut);
  const end: PenAnchor = copyOf({ x: cut.x, y: cut.y, ...(inHandle ? { inHandle } : {}) }, cut);
  set.anchors[loc.sub] = [start, ...sub.slice(loc.idx + 1), ...sub.slice(0, loc.idx), end];
  set.closed[loc.sub] = false;
  return true;
}

/** Flat indices of every anchor whose on-curve point falls inside `rect`. */
export function anchorsInRect(set: AnchorSet, rect: AnchorRect): number[] {
  const x2 = rect.x + rect.width;
  const y2 = rect.y + rect.height;
  const hits: number[] = [];
  let flat = 0;
  for (const sub of set.anchors) {
    for (const a of sub) {
      if (a.x >= rect.x && a.x <= x2 && a.y >= rect.y && a.y <= y2) hits.push(flat);
      flat++;
    }
  }
  return hits;
}
