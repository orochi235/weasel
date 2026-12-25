import { flatAnchorIndex, type AnchorSet } from './anchorEdits';
import { isStraightSegment, segmentEnds, type PenAnchor } from './anchors';
import { moveHandlesSymmetric, removeHandlesSymmetric, type AnchorSymmetry } from './anchorSymmetry';
import type { Point } from './cubicMath';
import { distance } from '../points2';
import { lerp } from '../scalar';

/** A curved segment's poise line: from its first handle's tip to its
 *  second's, with a grip at the middle. */
export interface PoiseLine {
  sub: number;
  segIdx: number;
  /** Flat index of the anchor the segment starts at, which names the segment
   *  the way an anchor's flat index names the anchor. */
  flat: number;
  /** Tip of the segment's first handle, the start anchor's out-handle. */
  from: Point;
  /** Tip of the segment's second handle, the end anchor's in-handle. */
  to: Point;
  /** Midway between the two tips. */
  grip: Point;
}

/**
 * The poise line of every curved segment in `set` that has both handles
 * pulled off their anchors, and whose grip scaling moves: not one whose
 * handles' offsets cancel, as a symmetric S-curve's do. Dragging a line's grip scales both handles
 * together ({@link scaleSegmentHandles}), which fills the curve out toward
 * its corner or flattens it toward its chord without turning either end.
 */
export function poiseLines(set: AnchorSet): PoiseLine[] {
  const out: PoiseLine[] = [];
  for (let sub = 0; sub < set.anchors.length; sub++) {
    const count = set.anchors[sub].length - (set.closed[sub] ? 0 : 1);
    for (let segIdx = 0; segIdx < count; segIdx++) {
      const handles = segmentHandles(set, sub, segIdx);
      if (!handles || !gripSlide(handles)) continue;
      const { from, to } = handles;
      out.push({
        sub,
        segIdx,
        flat: flatAnchorIndex(set, sub, segIdx),
        from: { ...from },
        to: { ...to },
        grip: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
      });
    }
  }
  return out;
}

/** The segment's anchors and handle tips, when it is curved with both
 *  handles off their anchors. */
function segmentHandles(
  set: AnchorSet,
  sub: number,
  segIdx: number,
): { a: PenAnchor; b: PenAnchor; from: Point; to: Point } | null {
  const ends = segmentEnds(set.anchors, set.closed, sub, segIdx);
  if (!ends || isStraightSegment(ends.a, ends.b)) return null;
  const { a, b } = ends;
  if (!a.outHandle || !b.inHandle) return null;
  if (distance(a, a.outHandle) === 0 || distance(b, b.inHandle) === 0) return null;
  return { a, b, from: a.outHandle, to: b.inHandle };
}

/** How the grip moves as both handles scale by `k`, `mid + k·w`, where `mid`
 *  is the chord's middle and `w` the handles' mean offset; null when `w` is
 *  too short beside the handles to move it. */
function gripSlide({ a, b, from, to }: { a: Point; b: Point; from: Point; to: Point }): { mid: Point; w: Point } | null {
  const w = { x: (from.x - a.x + to.x - b.x) / 2, y: (from.y - a.y + to.y - b.y) / 2 };
  if (!(Math.hypot(w.x, w.y) > GRIP_STILL * (distance(a, from) + distance(b, to)))) return null;
  return { mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, w };
}

/** Below this share of the handles' lengths, their mean offset leaves the grip where it is. */
const GRIP_STILL = 1e-6;

/**
 * Scale both handles of segment `(sub, segIdx)` by `factor`, each along its
 * own direction, so the segment keeps its end tangents. A smooth anchor at
 * either end stays smooth: its other handle points the same way as before.
 * `factor` at or below zero retracts both handles: it removes them, and their
 * images under `syms`, leaving the segment straight.
 *
 * Under `syms`, as `anchorSymmetries` gives them, every image of either handle
 * moves to the image of where that handle goes, the way `moveHandlesSymmetric`
 * moves a dragged handle's.
 *
 * Returns false when the segment is straight, lacks a handle off its anchor,
 * or nothing moved.
 */
export function scaleSegmentHandles(
  set: AnchorSet,
  sub: number,
  segIdx: number,
  factor: number,
  syms: readonly AnchorSymmetry[] = [],
): boolean {
  const handles = segmentHandles(set, sub, segIdx);
  if (!handles) return false;
  const k = Math.max(0, factor);
  if (k === 1) return false;
  const { a, b } = handles;
  // Both targets before either write: an image of the first handle can be the second.
  const out = scaledFrom(a, a.outHandle!, k);
  const into = scaledFrom(b, b.inHandle!, k);
  const next = segIdx + 1 === set.anchors[sub].length ? 0 : segIdx + 1;
  const outFlat = flatAnchorIndex(set, sub, segIdx);
  const inFlat = flatAnchorIndex(set, sub, next);
  const moved = moveHandlesSymmetric(set, [
    { flat: outFlat, side: 'out', ...out },
    { flat: inFlat, side: 'in', ...into },
  ], true, syms);
  if (k > 0) return moved;
  return removeHandlesSymmetric(set, [{ flat: outFlat, side: 'out' }, { flat: inFlat, side: 'in' }], syms);
}

/**
 * The factor {@link scaleSegmentHandles} takes to bring segment
 * `(sub, segIdx)`'s grip as near `to` as scaling can: `to` projected onto the
 * line the grip slides along as both handles grow. 1 when the segment has no
 * poise line ({@link poiseLines}). `scale`, a view's per-axis scale, measures
 * the projection as that view shows it, so the grip lands nearest `to` on
 * screen; default 1 on both axes.
 */
export function poiseFactorToward(
  set: AnchorSet, sub: number, segIdx: number, to: Point, scale: Point = { x: 1, y: 1 },
): number {
  const handles = segmentHandles(set, sub, segIdx);
  const slide = handles && gripSlide(handles);
  if (!slide) return 1;
  // k = 1 is where the grip is now.
  const { mid } = slide;
  const w = { x: slide.w.x * scale.x, y: slide.w.y * scale.y };
  const d = { x: (to.x - mid.x) * scale.x, y: (to.y - mid.y) * scale.y };
  const ww = w.x * w.x + w.y * w.y;
  return ww > 0 ? Math.max(0, (d.x * w.x + d.y * w.y) / ww) : 1;
}

/**
 * Give both handles of segment `(sub, segIdx)` the same proportion: each
 * reaches the same fraction of the way from its anchor to the corner where
 * the two handle lines cross, that fraction being the mean of the two they
 * had. Where the lines don't cross ahead of both handles, both take the mean
 * length instead. Directions are kept either way, and under `syms` every
 * image of either handle follows it, as in {@link scaleSegmentHandles}.
 *
 * Returns false when the segment is straight, lacks a handle off its anchor,
 * or the handles already match.
 */
export function equalizeSegmentHandles(
  set: AnchorSet,
  sub: number,
  segIdx: number,
  syms: readonly AnchorSymmetry[] = [],
): boolean {
  const handles = segmentHandles(set, sub, segIdx);
  if (!handles) return false;
  const { a, b, from, to } = handles;
  const lenA = distance(a, from);
  const lenB = distance(b, to);
  const ua = { x: (from.x - a.x) / lenA, y: (from.y - a.y) / lenA };
  const ub = { x: (to.x - b.x) / lenB, y: (to.y - b.y) / lenB };
  const corner = rayCrossing(a, ua, b, ub);
  let nextA: number;
  let nextB: number;
  if (corner && corner.ta >= lenA && corner.tb >= lenB) {
    const share = (lenA / corner.ta + lenB / corner.tb) / 2;
    nextA = share * corner.ta;
    nextB = share * corner.tb;
  } else {
    nextA = nextB = (lenA + lenB) / 2;
  }
  if (Math.abs(nextA - lenA) < 1e-9 && Math.abs(nextB - lenB) < 1e-9) return false;
  const next = segIdx + 1 === set.anchors[sub].length ? 0 : segIdx + 1;
  return moveHandlesSymmetric(set, [
    { flat: flatAnchorIndex(set, sub, segIdx), side: 'out', x: a.x + ua.x * nextA, y: a.y + ua.y * nextA },
    { flat: flatAnchorIndex(set, sub, next), side: 'in', x: b.x + ub.x * nextB, y: b.y + ub.y * nextB },
  ], true, syms);
}

/** Where the ray from `p` along `u` meets the ray from `q` along `v`, as the
 *  distance along each; null when they are parallel or meet behind either. */
function rayCrossing(p: Point, u: Point, q: Point, v: Point): { ta: number; tb: number } | null {
  const den = u.x * v.y - u.y * v.x;
  if (Math.abs(den) < 1e-12) return null;
  const dx = q.x - p.x;
  const dy = q.y - p.y;
  const ta = (dx * v.y - dy * v.x) / den;
  const tb = (dx * u.y - dy * u.x) / den;
  return ta > 0 && tb > 0 ? { ta, tb } : null;
}

function scaledFrom(anchor: Point, handle: Point, k: number): Point {
  return { x: lerp(anchor.x, handle.x, k), y: lerp(anchor.y, handle.y, k) };
}
