/** The anchors of a path as the Girth tool reads them, by flat `pathToAnchors` index. */
import {
  anchorEntriesOf, isStraightSegment, nearestSegmentT, pathToAnchors, scaleDelta, segmentEnds, segmentLength, type Point, type PolygonPath,
} from '@weasel-js/geom';
import type { StrokeEdgeSegment } from '@weasel-js/stroke';

export function anchorPoints(path: PolygonPath): Point[] {
  return pathToAnchors(path).anchors.flat().map((a) => ({ x: a.x, y: a.y }));
}

/** Each anchor's unit normal toward its right edge, from the directions the
 *  path leaves and enters it by. */
export function anchorNormals(path: PolygonPath): Point[] {
  const set = pathToAnchors(path);
  return set.anchors.flatMap((sub, s) => sub.map((a, i) => {
    const closed = set.closed?.[s] ?? false;
    const next = sub[i + 1] ?? (closed ? sub[0] : undefined);
    const prev = sub[i - 1] ?? (closed ? sub[sub.length - 1] : undefined);
    let tx = 0, ty = 0;
    // A segment's tangent at its end runs toward its first control point that is not on the end: a retracted
    // handle leaves it to the far one, and then to the far anchor.
    for (const [sign, points] of [[1, next && [a.outHandle, next.inHandle, next]], [-1, prev && [a.inHandle, prev.outHandle, prev]]] as const) {
      const p = points?.find((q) => q && Math.hypot(q.x - a.x, q.y - a.y) > 0);
      if (!p) continue;
      const len = Math.hypot(p.x - a.x, p.y - a.y);
      tx += sign * (p.x - a.x) / len;
      ty += sign * (p.y - a.y) / len;
    }
    const len = Math.hypot(tx, ty);
    return len > 0 ? { x: -ty / len, y: tx / len } : { x: 0, y: 1 };
  }));
}

/** A place on a path's segment, as `insertAnchorOnSegment` takes it, and the flat index of the anchor at each end. */
export interface PathPlace {
  sub: number;
  segIdx: number;
  t: number;
  ends: readonly [number, number];
}

/** The place nearest `at` on the one segment of `path` that `segment` names; null when it has no such segment. */
export function placeOn(path: PolygonPath, segment: StrokeEdgeSegment, at: Point): PathPlace | null {
  const { anchors, closed } = pathToAnchors(path);
  const entries = anchorEntriesOf(path);
  let base = 0;
  for (let sub = 0; sub < anchors.length; sub++) {
    const n = anchors[sub].length;
    for (let segIdx = 0; segIdx < n; segIdx++) {
      const ends = segmentEnds(anchors, closed, sub, segIdx);
      if (!ends) continue;
      const from = base + segIdx, to = base + (segIdx + 1) % n;
      // A curve that closes the subpath ends at an entry of its own, listed last.
      const end = segIdx + 1 === n ? entries[to].at(-1) : entries[to][0];
      if (entries[from][0] !== segment.from || end !== segment.to) continue;
      const hit = nearestSegmentT([[ends.a, ends.b]], at.x, at.y);
      return hit && { sub, segIdx, t: hit.t, ends: [from, to] };
    }
    base += n;
  }
  return null;
}

/** How far along `path` the anchor at each end of `place`'s segment lies from it, on screen at `scale`. */
export function lengthsToEnds(path: PolygonPath, place: PathPlace, scale: Point): [number, number] {
  const { anchors, closed } = pathToAnchors(path);
  const { a, b } = segmentEnds(anchors, closed, place.sub, place.segIdx)!;
  const points = isStraightSegment(a, b) ? [a, b] : [a, a.outHandle ?? a, b.inHandle ?? b, b];
  const coords = points.flatMap((p) => {
    const s = scaleDelta(p.x, p.y, scale);
    return [s.x, s.y];
  });
  return [segmentLength(coords, 2, 0, place.t), segmentLength(coords, 2, place.t, 1)];
}
