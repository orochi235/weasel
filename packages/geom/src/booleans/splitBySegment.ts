import type { Path, PathFillRule, PolygonPath } from '../path';
import type { Point } from '../paths/cubicMath';
import { pathUnion } from './ops';
import { frameOf } from './rounding';
import { type Contour, type Station, signedArea } from './contourSegments';
import { type Crossing, cutStations, findCrossings } from './cutCrossings';
import {
  distinctPoints, cutBetween, splitLoops, openClosedCut, interiorLoops, cutOutLoops, polylinesMeet,
} from './cutPolyline';
import {
  parseContours, type Subpath, parseSubpaths, contoursIntersect, isRounding, orientBoundaries,
} from './contours';
import { traceLoops, arcBetween } from './cutLoops';
import { assembleRegions, toPath, writePath } from './cutRegions';

export type { Point };

/** Options for `splitPathBySegment` and `splitPathByPolyline`. */
export interface SplitBySegmentOptions {
  /**
   * Flattening tolerance for the check that decides whether contours cross
   * each other. Only a path whose contours do cross is resolved by a union
   * first (see `splitPathByPolyline`).
   */
  flattenTolerance?: number;
}

/**
 * Split `path` along the finite segment a→b into closed pieces (Knife).
 * The same as {@link splitPathByPolyline} with a two-point cut.
 */
export function splitPathBySegment(
  path: Path,
  a: Point,
  b: Point,
  opts: SplitBySegmentOptions = {},
): Path[] | null {
  return splitPathByPolyline(path, [a, b], opts);
}

/**
 * Split `path` along the open polyline `cut` into closed pieces (Knife).
 *
 * Only chords the cut crosses end to end are cut: a stretch of the cut that
 * starts or stops inside the fill cuts nothing, and nothing beyond the cut's
 * ends is touched. Curves are split at the crossing parameters by de Casteljau
 * subdivision, so every piece keeps its quadratic and cubic segments; the new
 * edges follow the cut as straight lines, bends included.
 *
 * A loop the cut draws inside the fill, where it crosses its own track, cuts
 * out the region it encloses: that region is returned as its own piece, with
 * any hole it surrounds, and leaves a hole in the piece around it. A chord
 * running through a loop leaves the loop uncut. A closed cut (its last point
 * equal to its first) is one such loop or, where it crosses the boundary, is
 * cut as the chords it makes. Chords that cross each other are cut one after
 * another.
 *
 * Each connected piece the cut produces is returned as its own path, holes
 * included. Contours the cut misses entirely are returned together as one
 * final piece. A single chord that does not disconnect the shape (across a
 * ring, say) returns one slit piece.
 *
 * A path whose contours cross each other or themselves is first resolved into
 * non-overlapping rings by `pathUnion`, which keeps its curves except in the
 * few cases that union flattens (some tangencies, very large paths).
 *
 * Returns `null` when no chord is cut.
 */
export function splitPathByPolyline(
  path: Path,
  cut: readonly Point[],
  opts: SplitBySegmentOptions = {},
): Path[] | null {
  let pts = distinctPoints(cut);
  if (pts.length < 2) return null;
  const outRule = fillRuleOf(path);
  const boundaries = resolveBoundaries(path, opts);
  if (boundaries.length === 0) return null;

  pts = openClosedCut(pts, boundaries);
  const loops = interiorLoops(pts, boundaries);
  const pieces = knife(path, pts, opts, pts.length);
  if (loops.length === 0) return pieces;

  const regions = pieces ? pieces.map((p) => orientBoundaries(parseContours(p), outRule)) : [boundaries];
  if (!cutOutLoops(regions, loops, frameOf(path))) return pieces;
  return regions.map((r) => toPath(r, outRule));
}

const fillRuleOf = (path: Path): PathFillRule => (path.kind === 'polygon' ? path.fillRule : 'nonzero');

/** The contours bounding `path`'s fill, fill on their left. Contours that
 *  cross are first resolved by a union. */
function resolveBoundaries(path: Path, opts: SplitBySegmentOptions): Contour[] {
  const contours = parseContours(path);
  if (contoursIntersect(contours, opts.flattenTolerance ?? 0.5)) {
    return orientBoundaries(parseContours(pathUnion(path)), 'nonzero');
  }
  return orientBoundaries(contours, fillRuleOf(path));
}

function knife(path: Path, cut: Point[], opts: SplitBySegmentOptions, budget: number): Path[] | null {
  const outRule = fillRuleOf(path);
  const boundaries = resolveBoundaries(path, opts);
  if (boundaries.length === 0) return null;

  const crossings = findCrossings(boundaries, cut);
  const partner = new Map<Crossing, Crossing>();
  const chord = new Map<Crossing, Point[]>();
  const accepted: Point[][] = [];
  let deferred = false;
  for (let k = 0; k + 1 < crossings.length; k++) {
    const c0 = crossings[k], c1 = crossings[k + 1];
    if (!c0.enters || c1.enters || c1.s - c0.s <= 1e-9) continue;
    const run = splitLoops(cutBetween(cut, c0, c1)).spine;
    // A stretch that comes back out where it went in is all loop, and joins nothing.
    if (run.length < 2) continue;
    if (accepted.some((other) => polylinesMeet(run, other))) { deferred = true; continue; }
    accepted.push(run);
    partner.set(c0, c1);
    partner.set(c1, c0);
    chord.set(c0, run);
    chord.set(c1, run.slice().reverse());
  }
  if (partner.size === 0) return null;

  const { loops, untouched } = traceLoops(boundaries, partner, chord);

  const frame = frameOf(path);
  const islands = untouched.filter((c) => signedArea(c) > 0);
  // A chord from a hole back to a hole traces a hole: the hole it widens.
  const outers = loops.filter((c) => signedArea(c) > 0);
  const tracedHoles = loops.filter((c) => signedArea(c) < 0 && !isRounding([c], frame));
  // Islands are offered as homes too, so a hole inside one stays its hole.
  const holes = [...untouched.filter((c) => signedArea(c) < 0), ...tracedHoles];
  const traced = assembleRegions([...outers, ...islands], holes).slice(0, outers.length);
  const regions: Contour[][] = traced.filter((r) => !isRounding(r, frame));
  if (islands.length > 0) {
    const leftover = [...untouched, ...tracedHoles].filter((c) => !traced.some((r) => r.includes(c)));
    regions.push(leftover);
  }
  const pieces: Path[] = regions.map((r) => toPath(r, outRule));
  if (!deferred || budget <= 1) return pieces;
  return pieces.flatMap((p) => knife(p, cut, opts, budget - 1) ?? [p]);
}

/**
 * Split the stroke of `path` wherever the open polyline `cut` crosses it
 * (Scissors).
 *
 * Nothing is closed the way a fill closes it: an open subpath is cut into open
 * runs at each crossing, and a closed one is opened there, so a ring crossed
 * once becomes a single open run that starts and ends at the crossing. Curves
 * are split by de Casteljau subdivision, keeping their segment types. A
 * crossing at an end of an open subpath cuts nothing, and neither does a point
 * where the path only touches the cut.
 *
 * Each run is returned as its own path. Subpaths the cut misses are returned
 * together as one final piece.
 *
 * Returns `null` when nothing is cut.
 */
export function snipPathByPolyline(path: Path, cut: readonly Point[]): Path[] | null {
  const pts = distinctPoints(cut);
  if (pts.length < 2) return null;
  return snipSubpaths(parseSubpaths(path, false), (sub) => cutStations(sub.segs, sub.closed, pts))?.map(pieceWriter(path)) ?? null;
}

/** Writes subpaths snipped from `path` as a piece filled as it is. */
export function pieceWriter(path: Path): (subs: Subpath[]) => PolygonPath {
  const rule = fillRuleOf(path);
  const openFill = path.kind === 'polygon' ? path.openFill : undefined;
  return (subs) => {
    const piece = writePath(subs, rule);
    return openFill === undefined ? piece : { ...piece, openFill };
  };
}

/** `subpaths` cut at each one's `stationsOf`, in any order, a piece as its subpaths: each run between two cuts, then
 *  those with none together. Null when nothing is cut. */
export function snipSubpaths<S extends Subpath>(
  subpaths: readonly S[], stationsOf: (sub: S) => readonly Station[],
): Subpath[][] | null {
  const runs: Contour[] = [];
  const missed: Subpath[] = [];
  for (const sub of subpaths) {
    const stops = snipStops(sub, stationsOf(sub));
    if (stops.length === 0) { missed.push(sub); continue; }
    const segs = sub.segs;
    if (sub.closed) {
      for (let i = 0; i < stops.length; i++) {
        runs.push(arcBetween(segs, stops[i], stops[(i + 1) % stops.length], stops.length === 1));
      }
    } else {
      const last = segs[segs.length - 1];
      const all: Station[] = [
        { seg: 0, t: 0, pt: segs[0][0] },
        ...stops,
        { seg: segs.length - 1, t: 1, pt: last[last.length - 1] },
      ];
      for (let i = 0; i + 1 < all.length; i++) runs.push(arcBetween(segs, all[i], all[i + 1], false));
    }
  }
  if (runs.length === 0) return null;
  const pieces: Subpath[][] = runs.filter((r) => r.length > 0).map((r) => [{ segs: r, closed: false }]);
  if (missed.length > 0) pieces.push(missed);
  return pieces;
}

/** `stations` in order along `sub`, less any at an open end: one place is one stop however often it is crossed. */
function snipStops(sub: Subpath, stations: readonly Station[]): Station[] {
  const n = sub.segs.length;
  const eps = 1e-9;
  const sorted = stations
    .filter((st) => sub.closed || (st.seg + st.t > eps && st.seg + st.t < n - eps))
    .sort((x, y) => x.seg - y.seg || x.t - y.t);
  const out: Station[] = [];
  for (const { seg, t, pt } of sorted) {
    const prev = out[out.length - 1];
    if (prev && seg + t - (prev.seg + prev.t) <= eps) continue;
    out.push({ seg, t, pt });
  }
  if (sub.closed && out.length > 1 && out[0].seg + out[0].t + n - (out[out.length - 1].seg + out[out.length - 1].t) <= eps) {
    out.pop();
  }
  return out;
}
