/**
 * Snip: remove the piece of a stroke between the crossings on either side of
 * a point, as a drafting trim does.
 */

import type { Path, PolygonPath } from '../path';
import type { Point } from './cubicMath';
import { evalSeg, nearestOnSeg, subSeg, type Seg } from '../booleans/contourSegments';
import { onOutline, parseSubpaths, type ParsedSubpath } from '../booleans/contours';
import { crossingStops } from '../intersect/pathCrossings';
import { writeSubpaths, type SegmentRun } from '../intersect/writeSubpaths';
import { joinPathsFrom } from './pathOrigin';
import { placeSubpaths } from './splitSubpaths';
import { keepCorners } from './cornerRestore';
import { wrapPositive } from '../angle';

/** Options for {@link snipPathAt}. */
export interface SnipPathOptions {
  /** How far from the stroke `probe` may be, in the units `scale` measures in. Default: any distance. */
  radius?: number;
  /** Per-axis factors applied before measuring which segment `probe` is nearest and how far it is, such as a
   *  view's zoom, so that `radius` is in screen pixels. The cut itself stays in the path's own coordinates.
   *  Default 1 on both axes. */
  scale?: { x: number; y: number };
}

/** What {@link snipPathAt} did. */
export interface SnipResult {
  /** The path with the piece gone; it has no commands when nothing is left. */
  path: PolygonPath;
  /** The piece removed, as an open path. */
  removed: PolygonPath;
}

/** The stretch of `segs` between run positions `a` and `b`, where position
 *  `k + t` is parameter `t` on segment `k`. On a closed run `b` may pass the
 *  end and wrap round. */
function stretch(segs: readonly Seg[], a: number, b: number): Seg[] {
  const n = segs.length;
  const out: Seg[] = [];
  for (let k = Math.floor(a); k < b; k++) {
    const s = segs[wrapPositive(k, n)];
    const t0 = Math.max(0, a - k), t1 = Math.min(1, b - k);
    if (t1 <= t0) continue;
    const piece = subSeg(s, t0, t1, evalSeg(s, t0), evalSeg(s, t1));
    if (piece) out.push(piece);
  }
  return out;
}

/**
 * Remove the piece of `path`'s stroke that `probe` is nearest, bounded by the
 * nearest crossings on either side — with any of `cutters`, or with the path
 * itself. On an open subpath an end with no crossing before it bounds the
 * piece too, so a subpath touched only at its ends goes whole; a closed
 * subpath is opened, and one crossed at a single point is removed whole.
 *
 * Returns null when the probe is further than `radius` from the stroke (measured after `scale`), or
 * when nothing crosses or touches the subpath it is on. Curves are split where they are
 * cut and keep their type; other subpaths are left as they were.
 */
export function snipPathAt(
  path: Path,
  cutters: readonly Path[],
  probe: Point,
  opts: SnipPathOptions = {},
): SnipResult | null {
  const subs = parseSubpaths(path, false, undefined, true);
  const sx = opts.scale?.x ?? 1, sy = opts.scale?.y ?? 1;
  const scaled = sx !== 1 || sy !== 1;
  // An affine map keeps each segment's parameter, so the nearest `t` found on the scaled segment holds on the path.
  const measured = scaled ? { x: probe.x * sx, y: probe.y * sy } : probe;
  type Hit = { sub: ParsedSubpath; at: number; distance: number; dot: boolean };
  let hit: Hit | null = null;
  subs.forEach((sub) => {
    const first = sub.segs[0][0];
    const dot = sub.segs.every((s) => s.every((p) => p.x === first.x && p.y === first.y));
    sub.segs.forEach((s, k) => {
      const n = nearestOnSeg(scaled ? s.map((q) => ({ x: q.x * sx, y: q.y * sy })) : s, measured);
      if (!hit || n.distance < hit.distance || (n.distance === hit.distance && hit.dot && !dot)) {
        hit = { sub, at: k + n.t, distance: n.distance, dot };
      }
    });
  });
  const found = hit as Hit | null;
  if (!found || found.distance > (opts.radius ?? Infinity)) return null;

  const { segs, closed, index } = found.sub;
  if (found.dot) return snipDot(path, cutters, subs, found.sub);
  const n = segs.length;
  const touches = crossingStops(path, cutters)
    .filter((s) => s.sub === index)
    .map((s) => s.index + s.t);
  if (touches.length === 0) return null;
  const stops = touches
    .map((s) => (closed && s === n ? 0 : s))
    .filter((s) => closed || (s > 0 && s < n))
    .sort((p, q) => p - q);

  const below = stops.filter((s) => s <= found.at);
  const above = stops.filter((s) => s > found.at);
  const keep: SegmentRun[] = [];
  let removed: Seg[];
  if (closed) {
    if (stops.length === 0) return null;
    const lo = below.length > 0 ? below[below.length - 1] : stops[stops.length - 1] - n;
    const hi = above.length > 0 ? above[0] : stops[0] + n;
    removed = stretch(segs, lo, hi);
    const nextStart = above.length > 0 && below.length === 0 ? stops[stops.length - 1] : lo + n;
    if (stops[0] !== stops[stops.length - 1] && nextStart > hi) keep.push({ segs: stretch(segs, hi, nextStart), closed: false });
  } else {
    const lo = below.length > 0 ? below[below.length - 1] : 0;
    const hi = above.length > 0 ? above[0] : n;
    removed = stretch(segs, lo, hi);
    if (lo > 0) keep.push({ segs: stretch(segs, 0, lo), closed: false });
    if (hi < n) keep.push({ segs: stretch(segs, hi, n), closed: false });
  }

  const snipped = keepCorners([path], writeSubpaths(keep, path));
  return {
    path: path.kind === 'rect' ? snipped : withOthersAsHeld(path, index, snipped),
    removed: writeSubpaths([{ segs: removed, closed: false }], path),
  };
}

function snipDot(path: Path, cutters: readonly Path[], subs: readonly ParsedSubpath[], dot: ParsedSubpath): SnipResult | null {
  const point = dot.segs[0][0];
  const touches = (s: ParsedSubpath) => onOutline(point, s.segs);
  if (!subs.some((s) => s !== dot && touches(s))
    && !cutters.some((c) => parseSubpaths(c, false, undefined, true).some(touches))) return null;
  const empty = writeSubpaths([], path);
  return {
    path: path.kind === 'rect' ? empty : withOthersAsHeld(path, dot.index, empty),
    removed: writeSubpaths([{ segs: [[point, point]], closed: false }], path),
  };
}

/** `path` with its subpath `sub` replaced by `snipped`, every other subpath as
 *  `path` holds it, and `path`'s fill settings. */
function withOthersAsHeld(path: PolygonPath, sub: number, snipped: PolygonPath): PolygonPath {
  const parts: PolygonPath[] = [];
  placeSubpaths(path).forEach(({ sub: slice }, i) => {
    if (i !== sub) parts.push(slice);
    else if (snipped.commands.length > 0) parts.push(snipped);
  });
  // Rejoined in `path`'s own frame, so an untouched subpath keeps the coordinates it had.
  const joined = joinPathsFrom(parts, path.origin);
  return { ...joined, fillRule: path.fillRule, ...(path.openFill !== undefined ? { openFill: path.openFill } : {}) };
}
