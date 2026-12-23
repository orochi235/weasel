/**
 * Growing an open end of a path along the curve a `TugMode` draws: by a
 * distance, or until it meets another stroke.
 */

import type { Path, PolygonPath } from '../path';
import { segmentCrossings, type SegmentCrossing } from '../intersect/segmentIntersections';
import { pathSegments, type PathSegment } from '../intersect/pathSegments';
import { editAnchorSetTracked } from './anchorOrigins';
import { anchorsToPath, pathToAnchors } from './anchors';
import type { AnchorSet } from './anchorEdits';
import { resolveCorners } from './corners';
import { extendPathEnd, tugPathEnd, pathEndFrame, pathEndTrailingCurves } from './tugPathEnd';
import {
  easeLength, endBends, extensionPieces, type EaseOptions, type ExtensionPiece, type TugMode,
} from './pathEndExtension';
import { splitCubicPoints, type Point } from './cubicMath';
import { nearestOnCubic, nearestOnQuadratic, nearestOnSegment } from '../nearest';
import { originOf } from './pathOrigin';
import { lerp } from '../scalar';
import { flatPoints, segmentLength } from './segmentLength';

/** One end of an open subpath. `sub` counts subpaths as the path's anchor set
 *  (`pathToAnchors`) does, a bare `M` included. */
export interface OpenPathEnd {
  sub: number;
  end: 'first' | 'last';
}

/** Every end of every open subpath of `path` that has a direction to grow in. */
export function openPathEnds(path: Path): OpenPathEnd[] {
  if (path.kind !== 'polygon') return [];
  const set = pathToAnchors(path);
  return set.anchors.flatMap((_, sub) =>
    (['first', 'last'] as const).map((end) => ({ sub, end })).filter((e) => pathEndFrame(set, e)));
}

/** Where `end` sits and the unit direction it points out along, or null when
 *  it is no open end or has no direction there. */
export function openEndRay(path: Path, end: OpenPathEnd): { at: Point; dir: Point } | null {
  if (path.kind !== 'polygon') return null;
  const frame = pathEndFrame(pathToAnchors(path), end);
  return frame && { at: frame.point, dir: frame.tangent };
}

/** The stroke segments and the terminal group that supplies the end frame. */
function strokesOf(path: PolygonPath, end: OpenPathEnd): {
  segs: PathSegment[]; own: PathSegment[]; frameStroke: PathSegment | undefined;
} {
  const resolved = resolveCorners(path);
  const set = pathToAnchors(resolved);
  const trailing = pathEndTrailingCurves(set, end);
  let own: PathSegment[] = [];
  let frameStroke: PathSegment | undefined;
  const segs = set.anchors.flatMap((sub, s) => {
    // Stored in the frame they came from, which the crossing search pairs them with.
    const strokes = pathSegments(anchorsToPath([sub], [set.closed[s]], resolved));
    if (s === end.sub && trailing !== undefined) {
      own = end.end === 'last' ? strokes.slice(-1 - trailing) : strokes.slice(0, trailing + 1);
      frameStroke = end.end === 'last' ? own[0] : own[own.length - 1];
    }
    return strokes;
  });
  return { segs, own, frameStroke };
}

/** `pieces` up to parameter `t` of piece `i`, that piece cut there. */
function piecesTo(pieces: readonly ExtensionPiece[], i: number, t: number): ExtensionPiece[] {
  const piece = pieces[i];
  const [p0, p1, p2, p3] = piece.pts;
  const cut = piece.pts.length === 2
    ? [p0, t === 1 ? p1 : { x: lerp(p0.x, p1.x, t), y: lerp(p0.y, p1.y, t) }]
    : splitCubicPoints(p0, p1, p2, p3, t).left;
  return [...pieces.slice(0, i), { pts: cut, length: segmentLength(flatPoints(cut), 2) }];
}

/**
 * `path` with `end` carried `distance` further, by `tugPathEnd` in `mode`
 * (default `'tangent'`): a straight end grown straight gets longer, and
 * anything else gains segments that keep the tangent continuous. Null when the
 * end is not open or has no direction, or `distance` is not positive.
 */
export function tugOpenEnd(
  path: Path, end: OpenPathEnd, distance: number, mode: TugMode = 'tangent', opts: EaseOptions = {},
): PolygonPath | null {
  if (!(distance > 0) || path.kind !== 'polygon') return null;
  return editAnchorSetTracked(path, (set) => tugPathEnd(set, end, distance, mode, opts))?.path ?? null;
}

/** Options for {@link reachToMeet}. */
export interface ReachToMeetOptions extends EaseOptions {
  /** The furthest the end may travel, by arc length. Default, and for `Infinity`: as far as any stroke reaches. */
  maxDistance?: number;
  /** The curve the end travels along. Default `'eased'`. */
  mode?: TugMode;
}

/**
 * Reach `end` of `path` along the curve `opts.mode` draws to the first stroke
 * it meets — one of `boundaries`, or `path`'s own other segments. Returns the
 * extended path, the point it now ends at and how far it went by arc length,
 * or null when the curve meets nothing.
 */
export function reachToMeet(
  path: Path,
  boundaries: readonly Path[],
  end: OpenPathEnd,
  opts: ReachToMeetOptions = {},
): { path: PolygonPath; at: Point; distance: number } | null {
  if (path.kind !== 'polygon') return null;
  const reach = crossingPieces(path, boundaries, end, opts);
  if (!reach) return null;
  const next = editAnchorSetTracked(path, (set) => extendPathEnd(set, end, reach.pieces))?.path;
  const at = next && pathEndFrame(pathToAnchors(next), end)?.point;
  return next && at ? { path: next, at, distance: reach.distance } : null;
}

/** Extend a tracked anchor set with the exact pieces ending at its first crossing. */
export function reachPathEnd(
  set: AnchorSet, path: PolygonPath, boundaries: readonly Path[], end: OpenPathEnd, opts: ReachToMeetOptions,
): boolean {
  const reach = crossingPieces(anchorsToPath(set.anchors, set.closed, path), boundaries, end, opts);
  return reach !== null && extendPathEnd(set, end, reach.pieces);
}

function crossingPieces(
  path: PolygonPath, boundaries: readonly Path[], end: OpenPathEnd, opts: ReachToMeetOptions,
): { pieces: ExtensionPiece[]; distance: number } | null {
  const frame = pathEndFrame(pathToAnchors(path), end);
  if (!frame) return null;
  const mode = opts.mode ?? 'eased';
  const { segs, own, frameStroke } = strokesOf(path, end);
  const all = [
    ...boundaries.flatMap((boundary) => pathSegments(boundary).map((stroke) => ({
      stroke, origin: boundary.kind === 'polygon' ? originOf(boundary) : { x: 0, y: 0 },
    }))),
    ...segs.map((stroke) => ({ stroke, origin: originOf(path) })),
  ];
  const limit = opts.maxDistance ?? Infinity;
  let reach = limit === Infinity ? 0 : limit;
  if (limit === Infinity) {
    for (const { stroke: s } of all) {
      for (const p of s.pts) reach = Math.max(reach, Math.hypot(p.x - frame.point.x, p.y - frame.point.y));
    }
    // A curve bends away before it runs straight: let the straight run cover the reach on its own.
    if (mode === 'eased') reach += Math.min(easeLength(frame, opts), reach);
  }
  if (!(reach > 0)) return null;
  const endRoundoff = pointRoundoff(frame.point, originOf(path));
  const bends = endBends(frame, reach);
  const extent = bends && mode === 'curvature' ? Infinity
    : bends && mode === 'eased' ? Math.max(reach, easeLength(frame, opts)) : reach;
  const pieces = extensionPieces(frame, extent, mode, opts);
  let best: { d: number; i: number; t: number } | null = null;
  let walked = 0;
  let along: PathSegment[] = [];
  for (let i = 0; i < pieces.length && best === null; i++) {
    const coords = flatPoints(pieces[i].pts);
    const found = all.map(({ stroke, origin }) => ({ stroke, origin, hits: segmentCrossings(pieces[i].pts, stroke.pts) }));
    const run = runAlong(pieces[i].pts, found, along, (s, origin, h) =>
      i === 0 && (h.ta === 0 || alreadyTouching(frame.point, endRoundoff, s, origin, h)));
    along = run.next;
    for (const { stroke: s, origin, hits } of found) {
      for (const h of hits) {
        if (run.skip.has(h) || (own.includes(s) && isOwnContact(s, frameStroke, end, h, endRoundoff))) continue;
        const d = walked + segmentLength(coords, 2, 0, h.ta);
        if (!(d > 0 && d <= limit) || (best && d >= best.d)) continue;
        if (alreadyTouching(frame.point, endRoundoff, s, origin, h)) continue;
        best = { d, i, t: h.ta };
      }
    }
    walked += segmentLength(coords, 2);
  }
  if (best === null) return null;
  // The end goes where the search met the stroke: the same pieces, cut at the crossing, not a curve redrawn for its length.
  return { pieces: piecesTo(pieces, best.i, best.t), distance: best.d };
}

/**
 * The overlaps on straight `pts` that continue the contact the end already
 * has: a stroke it lies along from where it leaves, or from where the piece
 * before ran along `carried` to its end, and a collinear stroke sharing a
 * vertex where that one leaves off. Their far edges are where the contact
 * ends, not a meeting. Answers those hits, and the strokes still run along at
 * the piece's end.
 */
function runAlong(
  pts: readonly Point[],
  found: readonly { stroke: PathSegment; origin: Point; hits: SegmentCrossing[] }[],
  carried: readonly PathSegment[],
  atEnd: (s: PathSegment, origin: Point, h: SegmentCrossing) => boolean,
): { skip: Set<SegmentCrossing>; next: PathSegment[] } {
  const skip = new Set<SegmentCrossing>();
  const next: PathSegment[] = [];
  if (pts.length !== 2) return { skip, next };
  // Two lines cross twice only at the ends of the stretch they share.
  const overlaps = found.filter((f) => f.stroke.pts.length === 2 && f.hits.length === 2)
    .sort((a, b) => a.hits[0].ta - b.hits[0].ta);
  const joined: PathSegment[] = [];
  let reached = 0;
  for (const { stroke, origin, hits: [lo, hi] } of overlaps) {
    const continues = lo.ta <= reached && joined.some((c) => sharesVertex(c, stroke));
    if (!(continues || (lo.ta === 0 && carried.includes(stroke)) || atEnd(stroke, origin, lo))) continue;
    joined.push(stroke);
    skip.add(lo).add(hi);
    reached = Math.max(reached, hi.ta);
    if (hi.ta === 1) next.push(stroke);
  }
  return { skip, next };
}

const sharesVertex = (a: PathSegment, b: PathSegment): boolean =>
  [a.pts[0], a.pts[1]].some((p) => [b.pts[0], b.pts[1]].some((q) => p.x === q.x && p.y === q.y));

/**
 * Whether a crossing with the end's own strokes is where the end already sits:
 * the extension leaves there, and a full turn may come back to it. That is a
 * hit at the end's own parameter on its segment, found to a few millionths of
 * the segment for a tangent meeting; a crossing elsewhere on the segment counts
 * however near the end it passes. Zero-extent curves past it are all contact.
 */
function isOwnContact(s: PathSegment, frameStroke: PathSegment | undefined, end: OpenPathEnd, h: SegmentCrossing, roundoff: Point): boolean {
  if (s !== frameStroke) return true;
  const [a, b] = [s.pts[0], s.pts[s.pts.length - 1]];
  const touch = Math.max(Math.hypot(roundoff.x, roundoff.y), 1e-5 * Math.hypot(b.x - a.x, b.y - a.y));
  return Math.abs(segmentLength(flatPoints(s.pts), 2, h.tb, end.end === 'last' ? 1 : 0)) <= touch;
}

/** Float32 spacing in the stored frame, with double roundoff when adding its origin. */
function pointRoundoff(point: Point, origin: Point): Point {
  const spacing = (world: number, base: number) =>
    2 ** Math.max(-149, Math.floor(Math.log2(Math.abs(world - base))) - 23) + Math.abs(world) * Number.EPSILON;
  return { x: spacing(point.x, origin.x), y: spacing(point.y, origin.y) };
}

function alreadyTouching(point: Point, roundoff: Point, stroke: PathSegment, origin: Point, hit: Point): boolean {
  const { pts } = stroke;
  let x = roundoff.x, y = roundoff.y;
  for (const p of pts) {
    const step = pointRoundoff(p, origin);
    x = Math.max(x, roundoff.x + step.x);
    y = Math.max(y, roundoff.y + step.y);
  }
  const tolerance = Math.max(1e-7, Math.hypot(x, y));
  if (Math.hypot(hit.x - point.x, hit.y - point.y) > tolerance) return false;
  const [a, b, c, d] = pts;
  const nearest = d ? nearestOnCubic(point.x, point.y, a.x, a.y, b.x, b.y, c.x, c.y, d.x, d.y)
    : c ? nearestOnQuadratic(point.x, point.y, a.x, a.y, b.x, b.y, c.x, c.y)
      : nearestOnSegment(point.x, point.y, a.x, a.y, b.x, b.y);
  return Math.abs(nearest.x - point.x) <= x && Math.abs(nearest.y - point.y) <= y;
}
