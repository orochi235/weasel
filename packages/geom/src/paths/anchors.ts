/**
 * Counts the path anchors used by the per-anchor coloring surface. An
 * "anchor" is the destination point of a path command: M, L, C, Q each
 * contribute one (the (x, y) where the pen ends up); Z contributes none
 * (it closes back to the subpath's first M). RectPath has four implicit
 * anchors — the corners — matching its M/L/L/L/Z stroke tessellation.
 *
 * Consumers use this to size their per-anchor color array; the renderer
 * uses it to validate the array length in dev builds.
 */

import { PATH_C, PATH_L, PATH_M, PATH_Q, PATH_Z, forEachSegment } from '../commands';
import { nearestOnCubic, nearestOnSegment } from '../nearest';
import type { Path, PolygonPath } from '../path';
import { originOf, worldCoords } from './pathOrigin';
import { lerp } from '../scalar';
import type { Point } from './cubicMath';
import { cornerSpecAt, type CornerSpec } from './cornerSpec';

/** One anchor of an editable path: its on-curve point plus the two control
 *  handles that shape the segments either side of it. Handles are in the same
 *  space as the point, and absent when the adjoining segment is straight. */
export interface PenAnchor {
  x: number;
  y: number;
  inHandle?: { x: number; y: number };
  outHandle?: { x: number; y: number };
  /** The corner shape cut at this anchor (`PolygonPath.corners`). */
  corner?: CornerSpec;
}

/**
 * Derive a per-subpath anchor model from a PolygonPath. Subpaths split on
 * every `M` command, and a drawing command after a `Z` starts one at the
 * closed subpath's start; a subpath is closed iff it ends with `Z`.
 *
 * Cubic-segment control points become the outHandle of the previous anchor
 * and the inHandle of the next anchor. A closed subpath whose last curve ends
 * exactly on its first point holds that point twice; the two are one anchor,
 * and the curve's second control is that anchor's inHandle. The exception is a curve
 * that starts there too, both controls on its ends: that is the straight closing edge
 * `anchorsToPath` writes out after a last anchor on the first, and gives no handles. Quadratic segments are
 * degree-elevated to the cubic that traces the same curve (each handle two thirds of the way
 * from its end to the control point), so re-encoding the anchors loses no geometry. Linear
 * segments produce anchors with no handles.
 */
export function pathToAnchors(
  path: PolygonPath,
): { anchors: PenAnchor[][]; closed: boolean[] } {
  return decodeAnchors(path, true);
}

/**
 * `pathToAnchors`, with `elevate: false` giving both handles of a quadratic its one control
 * point unchanged: not the same curve, but a walk that says which point each handle came from.
 */
export function decodeAnchors(
  path: PolygonPath,
  elevate: boolean,
): { anchors: PenAnchor[][]; closed: boolean[] } {
  const { commands } = path;
  const coords = worldCoords(path);
  const anchors: PenAnchor[][] = [];
  const closed: boolean[] = [];
  let current: PenAnchor[] | null = null;
  // A subpath a drawing command opens without an `M` starts at an anchor the
  // command stream does not count, so no corner spec is indexed to it.
  const implicit = new Set<PenAnchor>();

  forEachSegment(commands, coords, (cmd, ci, penX, penY, i, opensSubpath) => {
    if (opensSubpath) {
      const start = { x: penX, y: penY };
      implicit.add(start);
      current = [start];
    }
    switch (cmd) {
      case PATH_M: {
        if (current) { anchors.push(current); closed.push(false); }
        current = [{ x: coords[ci], y: coords[ci + 1] }];
        break;
      }
      case PATH_L: {
        if (!current) throw new Error('pathToAnchors: L without prior M');
        current.push({ x: coords[ci], y: coords[ci + 1] });
        break;
      }
      case PATH_C: {
        if (!current) throw new Error('pathToAnchors: C without prior M');
        const prev = current[current.length - 1];
        prev.outHandle = { x: coords[ci], y: coords[ci + 1] };
        current.push({
          x: coords[ci + 4], y: coords[ci + 5],
          inHandle: { x: coords[ci + 2], y: coords[ci + 3] },
        });
        break;
      }
      case PATH_Q: {
        if (!current) throw new Error('pathToAnchors: Q without prior M');
        const qx = coords[ci], qy = coords[ci + 1];
        const ex = coords[ci + 2], ey = coords[ci + 3];
        const prev = current[current.length - 1];
        const k = elevate ? 2 / 3 : 1;
        prev.outHandle = { x: lerp(prev.x, qx, k), y: lerp(prev.y, qy, k) };
        current.push({ x: ex, y: ey, inHandle: { x: lerp(ex, qx, k), y: lerp(ey, qy, k) } });
        break;
      }
      case PATH_Z: {
        if (current) {
          foldClosingCurve(current, commands[i - 1]);
          anchors.push(current);
          closed.push(true);
          current = null;
        }
        break;
      }
      default:
        throw new Error(`pathToAnchors: unknown command ${cmd}`);
    }
  }, originOf(path));
  if (current) { anchors.push(current); closed.push(false); }
  if (path.corners) {
    let flat = 0;
    for (const sub of anchors) {
      for (const a of sub) {
        if (implicit.has(a)) continue;
        const corner = cornerSpecAt(path, flat++);
        if (corner) a.corner = { ...corner };
      }
    }
  }
  return { anchors, closed };
}

/** Merge a closing curve's end anchor into the subpath's first anchor when
 *  the two coincide. */
function foldClosingCurve(sub: PenAnchor[], command: number): void {
  if (sub.length < 2) return;
  const first = sub[0];
  const last = sub[sub.length - 1];
  if (!last.inHandle || last.x !== first.x || last.y !== first.y) return;
  sub.pop();
  const prev = sub[sub.length - 1];
  if (isSpelledClosingEdge(prev, first, prev.outHandle, last.inHandle, command)) {
    delete prev.outHandle;
    return;
  }
  first.inHandle = last.inHandle;
}

const onPoint = (h: Point | undefined, p: Point): boolean => h !== undefined && h.x === p.x && h.y === p.y;

/**
 * Whether a closed subpath's last curve, running from anchor `prev` to the
 * subpath's first anchor at `seam` with controls `prevOut` and `seamIn`, is the
 * straight closing edge {@link writeAnchors} spells out: no length, and each
 * control on its own end. Such a curve gives neither anchor a handle. Every
 * reader that folds a closing curve into the first anchor asks this, so the
 * encoding has one definition.
 */
export function isSpelledClosingEdge(prev: Point, seam: Point, prevOut: Point | undefined, seamIn: Point | undefined, command: number = PATH_C): boolean {
  return command === PATH_C && onPoint(seam, prev) && onPoint(prevOut, prev) && onPoint(seamIn, seam);
}

export { anchorsToPath, writeAnchors } from './anchorWrite';

const SMOOTH_THRESHOLD = 0.001;

/**
 * Returns true if the anchor's in-handle and out-handle are collinear with
 * the anchor point and on opposite sides of it, indicating "smooth" (mirror-drag) behavior. Detected via
 * the magnitude of the normalized cross product of the two handle vectors.
 *
 * Edge cases:
 *   - Missing in or out handle → false (corner by definition).
 *   - Either handle at zero distance from anchor → false.
 */
export function isAnchorSmooth(a: PenAnchor): boolean {
  if (!a.inHandle || !a.outHandle) return false;
  const inDX = a.inHandle.x - a.x;
  const inDY = a.inHandle.y - a.y;
  const outDX = a.outHandle.x - a.x;
  const outDY = a.outHandle.y - a.y;
  const inLen = Math.hypot(inDX, inDY);
  const outLen = Math.hypot(outDX, outDY);
  if (inLen === 0 || outLen === 0) return false;
  // For collinear handles on opposite sides of the anchor, the cross product
  // of the two handle vectors should be zero and their dot product negative;
  // two handles pointing the same way make a cusp. Normalize by both magnitudes.
  const cross = (inDX * outDY - inDY * outDX) / (inLen * outLen);
  return inDX * outDX + inDY * outDY < 0 && Math.abs(cross) < SMOOTH_THRESHOLD;
}

/** How many anchors a path has. Matches the per-anchor arrays the renderer
 *  expects for `vertexColors`. */
export function countPathAnchors(path: Path): number {
  if (path.kind === 'rect') return 4;
  const cmds = path.commands;
  let n = 0;
  for (let i = 0; i < cmds.length; i++) {
    const c = cmds[i];
    if (c === PATH_M || c === PATH_L || c === PATH_C || c === PATH_Q) n++;
  }
  return n;
}

/** Whether `sub` is a closed loop of one anchor with a handle: a curve from
 *  that anchor back to itself, its one segment. With no handle it has none. */
export function isOneAnchorLoop(sub: readonly PenAnchor[], closed: boolean | undefined): boolean {
  return sub.length === 1 && closed === true && Boolean(sub[0].inHandle || sub[0].outHandle);
}

/** The segment `(sub, segIdx)` as its two end anchors, or null when it
 *  doesn't exist. `segIdx === sub.length - 1` names a closed subpath's
 *  closing segment, which runs from the last anchor back to the first; on a
 *  {@link isOneAnchorLoop} both ends are that one anchor. */
export function segmentEnds(
  anchors: readonly PenAnchor[][],
  closed: readonly boolean[] | undefined,
  sub: number,
  segIdx: number,
): { a: PenAnchor; b: PenAnchor } | null {
  const s = anchors[sub];
  if (!s || !Number.isInteger(segIdx) || segIdx < 0) return null;
  if (segIdx + 1 < s.length) return { a: s[segIdx], b: s[segIdx + 1] };
  if (closed?.[sub] && (s.length > 1 || isOneAnchorLoop(s, true)) && segIdx === s.length - 1) return { a: s[segIdx], b: s[0] };
  return null;
}

/** Whether the segment from `a` to `b` is a straight line (no handles). */
export function isStraightSegment(a: PenAnchor, b: PenAnchor): boolean {
  return a.outHandle == null && b.inHandle == null;
}

/** Nearest parameter on one segment to `(x, y)`, with its squared distance.
 *  A straight segment is parameterized by arc length (`t` is the fraction of
 *  the way from `a` to `b`), matching how {@link insertAnchorOnSegment}
 *  splits one. */
function nearestOnAnchorSpan(a: PenAnchor, b: PenAnchor, x: number, y: number): { t: number; d2: number } {
  const p1 = a.outHandle ?? a;
  const p2 = b.inHandle ?? b;
  const hit = isStraightSegment(a, b)
    ? nearestOnSegment(x, y, a.x, a.y, b.x, b.y)
    : nearestOnCubic(x, y, a.x, a.y, p1.x, p1.y, p2.x, p2.y, b.x, b.y);
  return { t: hit.t, d2: hit.distance * hit.distance };
}

/** The segment of a decoded path nearest `(wx, wy)`, and the parameter `t`
 *  on it closest to that point. Pass `closed` (from `pathToAnchors`) to
 *  include each closed subpath's closing segment, reported as
 *  `segIdx === sub.length - 1`. `t` spans `[0, 1]`, endpoints included.
 *  Returns `null` only when there are no segments. */
export function nearestSegmentT(
  anchors: PenAnchor[][],
  wx: number,
  wy: number,
  closed?: readonly boolean[],
): { sub: number; segIdx: number; t: number } | null {
  let bestD2 = Infinity;
  let best: { sub: number; segIdx: number; t: number } | null = null;
  for (let s = 0; s < anchors.length; s++) {
    const segCount = anchors[s].length - (closed?.[s] ? 0 : 1);
    for (let i = 0; i < segCount; i++) {
      const ends = segmentEnds(anchors, closed, s, i);
      if (!ends) continue;
      const hit = nearestOnAnchorSpan(ends.a, ends.b, wx, wy);
      if (hit.d2 < bestD2) {
        bestD2 = hit.d2;
        best = { sub: s, segIdx: i, t: hit.t };
      }
    }
  }
  return best;
}
