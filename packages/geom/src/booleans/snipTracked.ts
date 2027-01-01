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
import { missedSubpaths, pieceWriter, snipSubpaths } from './splitBySegment';

/** A piece of a snipped path. */
export interface SnippedPiece {
  path: PolygonPath;
  /** For each point of `path`, where it lies on the path it was cut from, as `editAnchorSetTracked` answers for an
   *  edit: a cut's end is a blend along the segment it was cut on. A control point has none. */
  origins: (PointOrigin | null)[];
}

/** A piece as cut, before any corner it carries whole is restored, and what each of its segments is of the path it was
 *  cut from. */
interface Cut { path: PolygonPath; origins: (PointOrigin | null)[] }

/** `path` cut at each subpath's `stationsOf`, or null where that is nowhere. A point a corner's cut draws counts as the
 *  corner's anchor. */
function cutAt(path: Path, stationsOf: (sub: ParsedSubpath) => readonly Station[]): Cut[] | null {
  const resolved = path.kind === 'polygon' ? resolveCornersWithSources(path) : null;
  const geometry = resolved?.path ?? path;
  const source = (k: number) => resolved?.anchorSources?.[k] ?? k;
  const write = pieceWriter(path);
  const result = snipSubpaths(parseSubpaths(geometry, false, (a, b) => ({ a: source(a), b: source(b), t0: 0, t1: 1 })), stationsOf);
  if (!result) return null;
  const pieces = result.runs.map((subs) => {
    const arriving = subs.flatMap((sub) => [undefined, ...sub.segs.map((seg) => seg.source)]);
    const piece = write(subs);
    return { path: piece, origins: anchorOrigins(piece, (_from, to) => arriving[to]) };
  });
  const missed = missedSubpaths(geometry, result.cut);
  if (missed) pieces.push({
    path: missed.path,
    origins: missed.sources.map((index) => {
      const anchor = source(index);
      return anchor < 0 ? null : { a: anchor, b: anchor, t: 0 };
    }),
  });
  return pieces;
}

/** `whole` cut at each subpath's `stationsOf`, a corner a piece carries whole kept, or null where that is nowhere. */
export function snipAt(whole: Path, stationsOf: (sub: ParsedSubpath) => readonly Station[]): SnippedPiece[] | null {
  return cutAt(whole, stationsOf)?.map(({ path, origins: own }) => {
    const { path: piece, sources } = keepCornersTracked([whole], path);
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
  return cutAt(path, (sub) => cutStations(sub.segs, sub.closed, pts))?.map(({ path: piece, origins }) =>
    ({ path: piece, origins: pointOriginsOf(path, piece, origins) })) ?? null;
}
