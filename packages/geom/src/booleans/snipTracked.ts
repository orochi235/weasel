/** Snipping a path's stroke with where every point of each piece came from. */
import { PATH_M, PATH_Z } from '../commands';
import type { Path, PolygonPath } from '../path';
import type { PointOrigin } from '../paths/anchorOrigins';
import { pointOriginsOf } from '../paths/anchorValues';
import { keepCornersTracked } from '../paths/cornerRestore';
import { resolveCornersWithSources } from '../paths/corners';
import type { Point } from '../paths/cubicMath';
import { cutStations } from './cutCrossings';
import { distinctPoints } from './cutPolyline';
import type { SegSource, Station } from './contourSegments';
import { parseSubpaths, type ParsedSubpath, type SegSourceReader } from './contours';
import { pieceWriter, snipSubpaths } from './splitBySegment';

/** A piece of a snipped path. */
export interface SnippedPiece {
  path: PolygonPath;
  /** For each point of `path`, where it lies on the path it was cut from, as `editAnchorSetTracked` answers for an
   *  edit: a cut's end is a blend along the segment it was cut on. A control point has none. */
  origins: (PointOrigin | null)[];
}

/** A piece as cut, before any corner it carries whole is restored, and what each of its segments is of the path it was
 *  cut from. */
interface Cut { path: PolygonPath; sourceOf: SegSourceReader }

/** `path` cut at each subpath's `stationsOf`, or null where that is nowhere. A point a corner's cut draws counts as the
 *  corner's anchor. */
function cutAt(path: Path, stationsOf: (sub: ParsedSubpath) => readonly Station[]): Cut[] | null {
  const from = path.kind === 'polygon' ? resolveCornersWithSources(path).anchorSources : null;
  const source = (k: number) => from?.[k] ?? k;
  const write = pieceWriter(path);
  return snipSubpaths(parseSubpaths(path, false, (a, b) => ({ a: source(a), b: source(b), t0: 0, t1: 1 })), stationsOf)?.map((subs) => {
    // One entry per anchor written, for the segment that arrives there; none arrives at a move.
    const arriving = subs.flatMap((sub) => [undefined, ...sub.segs.map((seg) => seg.source)]);
    return { path: write(subs), sourceOf: (_from, to) => arriving[to] };
  }) ?? null;
}

/** `whole` cut at each subpath's `stationsOf`, a corner a piece carries whole kept, or null where that is nowhere. */
export function snipAt(whole: Path, stationsOf: (sub: ParsedSubpath) => readonly Station[]): SnippedPiece[] | null {
  return cutAt(whole, stationsOf)?.map(({ path, sourceOf }) => {
    const { path: piece, sources } = keepCornersTracked([whole], path);
    const own = anchorOrigins(path, sourceOf);
    return { path: piece, origins: pointOriginsOf(whole, piece, sources ? sources.map((k) => own[k] ?? null) : own) };
  }) ?? null;
}

/** Where each anchor of `path` lies: at the start of the segment that leaves it, or the end of the one it ends on. */
function anchorOrigins(path: PolygonPath, sourceOf: SegSourceReader): (PointOrigin | null)[] {
  const out: (PointOrigin | null)[] = [];
  path.commands.forEach((cmd, i) => {
    if (cmd === PATH_Z) return;
    const k = out.length;
    const next = path.commands[i + 1];
    const leaving = next === undefined || next === PATH_M || next === PATH_Z ? undefined : sourceOf(k, k + 1);
    const arriving = cmd === PATH_M ? undefined : sourceOf(k - 1, k);
    out.push(leaving ? originAt(leaving, leaving.t0) : arriving ? originAt(arriving, arriving.t1) : null);
  });
  return out;
}

function originAt({ a, b }: SegSource, t: number): PointOrigin | null {
  // A start no command stores takes after the anchor its segment runs to.
  const from = a < 0 ? b : a, to = b < 0 ? a : b;
  if (from < 0) return null;
  if (t <= 0 || from === to) return { a: from, b: from, t: 0 };
  return t >= 1 ? { a: to, b: to, t: 0 } : { a: from, b: to, t, made: true };
}

/** `snipPathByPolyline`, each piece with where its points came from. */
export function snipPathByPolylineTracked(path: Path, cut: readonly Point[]): SnippedPiece[] | null {
  const pts = distinctPoints(cut);
  if (pts.length < 2) return null;
  // The untracked form leaves cut corners expanded, so the pieces here do too.
  return cutAt(path, (sub) => cutStations(sub.segs, sub.closed, pts))?.map(({ path: piece, sourceOf }) =>
    ({ path: piece, origins: pointOriginsOf(path, piece, anchorOrigins(piece, sourceOf)) })) ?? null;
}
