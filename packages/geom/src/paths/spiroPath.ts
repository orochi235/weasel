/**
 * Spiro curves as cubic paths, and back. A solved curve is written as cubics,
 * each spiral segment split into as many as it takes to stay within tolerance,
 * so most anchors of the path are not spiro points. `at` records which are:
 * `at[i]` is the flat anchor index of point `i`, counted across subpaths. The
 * points are then read back out of the path itself, so whatever moves the path
 * — a move, a resize, a rotation — moves them with it.
 */
import type { PolygonPath } from '../path';
import { anchorsToPath, pathToAnchors, type PenAnchor } from './anchors';
import type { PointOrigin } from './anchorOrigins';
import { anchorOriginsOf } from './anchorValues';
import type { Point } from './cubicMath';
import { eulerCubicError, eulerSegmentCubic, subEulerSegment, type EulerSegment } from './eulerSpiral';
import { originFor } from './pathOrigin';
import { distance } from '../points2';
import { solveSpiro, type SpiroKind, type SpiroPoint, type SpiroSegment } from './spiro';

/** One subpath of a spiro curve: its points, and whether it closes. */
export interface SpiroContour {
  points: SpiroPoint[];
  closed: boolean;
}

/** A spiro curve written as a cubic path, with the anchor each point became. */
export interface SpiroPath {
  path: PolygonPath;
  /** The distinct flat anchor index of each point, in contour order. */
  at: number[];
}

/** Options for {@link spiroToPath}. */
export interface SpiroToPathOptions {
  /** The furthest a cubic may stray from its spiral, as a fraction of that
   *  segment's arc length: positive and finite, or `RangeError`. Default `1e-4`.
   *  Includes float32 storage error. A segment warns when storage precision or
   *  the 1024-cubic limit prevents it from meeting the tolerance. */
  tolerance?: number;
  /** The path being reshaped, whose fill rules the result keeps. */
  like?: PolygonPath;
}

/** Counts tried one by one before jumping ahead by the error's rate of fall. */
const STEPPED_PIECES = 16;
/** The most pieces one segment is split into; past it the tolerance is missed with a warning. */
const MAX_PIECES = 1024;

interface Piece { end: EulerSegment; c1: Point; c2: Point }
interface Fit { pieces: Piece[]; worst: number; unstored: number }
interface Miss { length: number; error: number; pieces: number; precision: Point | null }

const storedAt = (frame: Point, p: Point): Point => ({
  x: frame.x + Math.fround(p.x - frame.x),
  y: frame.y + Math.fround(p.y - frame.y),
});

function piecesOf(spiral: EulerSegment, m: number, frame: Point, limit: number): Fit {
  const pieces: Piece[] = [];
  let worst = 0, unstored = 0;
  for (let j = 0; j < m; j++) {
    const piece = m === 1 ? spiral : subEulerSegment(spiral, j / m, (j + 1) / m);
    const { c1, c2 } = eulerSegmentCubic(piece);
    pieces.push({ end: piece, c1, c2 });
    const error = eulerCubicError(piece, storedAt(frame, c1), storedAt(frame, c2), storedAt(frame, piece.p0), storedAt(frame, piece.p1));
    worst = Math.max(worst, error);
    if (error > limit) unstored = Math.max(unstored, eulerCubicError(piece, c1, c2));
  }
  return { pieces, worst, unstored };
}

function cubicPieces(spiral: EulerSegment, tol: number, frame: Point, misses: Miss[]): Piece[] {
  const limit = tol * spiral.length;
  const endError = Math.max(distance(spiral.p0, storedAt(frame, spiral.p0)), distance(spiral.p1, storedAt(frame, spiral.p1)));
  let m = 1;
  let best: Fit | undefined;
  for (;;) {
    const fit = piecesOf(spiral, m, frame, limit);
    if (!best || fit.worst < best.worst) best = fit;
    if (fit.worst <= limit) return fit.pieces;
    const precision = endError > limit || fit.unstored <= limit / 8;
    if (precision || m === MAX_PIECES) {
      misses.push({ length: spiral.length, error: best.worst, pieces: best.pieces.length, precision: precision ? spiral.p0 : null });
      return best.pieces;
    }
    // Past the stepped counts the fit error falls about as m⁻⁴.
    m = Math.min(MAX_PIECES, m < STEPPED_PIECES ? m + 1 : Math.ceil(m * Math.max(1.1, (fit.unstored / limit) ** 0.25)));
  }
}

function contourAnchors(
  c: SpiroContour, segments: readonly SpiroSegment[], tol: number, frame: Point, misses: Miss[],
): { anchors: PenAnchor[]; at: number[] } {
  const anchors: PenAnchor[] = [];
  const at: number[] = [];
  // The handle the last piece of a segment arrives with, for the point after it.
  let arriving: { x: number; y: number } | null = null;
  c.points.forEach((p, i) => {
    at.push(anchors.length);
    anchors.push({ x: p.x, y: p.y, ...(arriving ? { inHandle: arriving } : {}) });
    arriving = null;
    const segment = segments[i];
    if (!segment) return;
    if (!segment.spiral) {
      const length = distance(segment.from, segment.to);
      const error = Math.max(distance(segment.from, storedAt(frame, segment.from)), distance(segment.to, storedAt(frame, segment.to)));
      if (length > 0 && error > tol * length) misses.push({ length, error, pieces: 1, precision: segment.from });
      return;
    }
    const pieces = cubicPieces(segment.spiral, tol, frame, misses);
    pieces.forEach((piece, j) => {
      anchors[anchors.length - 1].outHandle = { x: piece.c1.x, y: piece.c1.y };
      const c2 = { x: piece.c2.x, y: piece.c2.y };
      if (j < pieces.length - 1) anchors.push({ x: piece.end.p1.x, y: piece.end.p1.y, inHandle: c2 });
      else arriving = c2;
    });
  });
  if (arriving) anchors[0].inHandle = arriving;
  return { anchors, at };
}

/**
 * Solve each contour and write it as a cubic path. Straight segments carry no
 * handles.
 */
export function spiroToPath(contours: readonly SpiroContour[], options: SpiroToPathOptions = {}): SpiroPath {
  const tol = options.tolerance ?? 1e-4;
  if (!(tol > 0 && tol < Infinity)) throw new RangeError(`spiroToPath: tolerance must be positive and finite, got ${tol}`);
  const solved = contours.filter((c) => c.points.length > 0).map((c) => ({ c, segments: solveSpiro(c.points, c.closed) }));
  const points = solved.flatMap(({ c, segments }) => [
    ...c.points,
    ...segments.flatMap(({ spiral }) => {
      if (!spiral) return [];
      const { c1, c2 } = eulerSegmentCubic(spiral);
      return [c1, c2];
    }),
  ]);
  const original = options.like?.origin ?? originFor(points.flatMap(({ x, y }) => [x, y]));
  let fitted = fitContours(solved, tol, original, options.like);
  if (!original && fitted.path.origin) fitted = fitContours(solved, tol, fitted.path.origin, options.like);
  const precision = fitted.misses.reduce<Miss | undefined>((worst, miss) => (
    miss.precision && (!worst || miss.error / miss.length > worst.error / worst.length) ? miss : worst
  ), undefined)?.precision;
  if (precision) {
    const near = { x: Math.round(precision.x), y: Math.round(precision.y) };
    for (const frame of [boundsCenter(points), near]) {
      if (!frame || (frame.x === fitted.path.origin?.x && frame.y === fitted.path.origin?.y)) continue;
      const rebased = fitContours(solved, tol, frame, options.like);
      if (worstMiss(rebased.misses) < worstMiss(fitted.misses)) fitted = rebased;
      if (fitted.misses.length === 0) break;
    }
  }
  const { subs, path, ats, misses } = fitted;
  for (const { length, error, pieces } of misses) {
    console.warn(`spiroToPath: a segment strays ${error / length} of its length at ${pieces} pieces, past the tolerance ${tol}`);
  }
  // A closing point on the first one as the path stores it, reached by a curve, reads back
  // folded into the first anchor (`pathToAnchors`): name the first anchor for it.
  const read = pathToAnchors(path).anchors;
  const at: number[] = [];
  let base = 0;
  ats.forEach((written, s) => {
    const folded = read[s].length < subs[s].length;
    for (const i of written) at.push(base + (folded && i === subs[s].length - 1 ? 0 : i));
    base += read[s].length;
  });
  return { path, at };
}

function boundsCenter(points: readonly Point[]): Point | undefined {
  if (points.length === 0) return undefined;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const { x, y } of points) {
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
  }
  return { x: minX / 2 + maxX / 2, y: minY / 2 + maxY / 2 };
}

const worstMiss = (misses: readonly Miss[]): number =>
  misses.reduce((worst, miss) => Math.max(worst, miss.error / miss.length), 0);

function fitContours(
  solved: readonly { c: SpiroContour; segments: SpiroSegment[] }[], tol: number, frame: Point | undefined,
  like: PolygonPath | undefined,
) {
  const misses: Miss[] = [];
  const written = solved.map(({ c, segments }) => contourAnchors(c, segments, tol, frame ?? { x: 0, y: 0 }, misses));
  const subs = written.map(({ anchors }) => anchors);
  const ats = written.map(({ at }) => at);
  const base: PolygonPath = like ?? {
    kind: 'polygon', commands: new Uint8Array(), coords: new Float32Array(), fillRule: 'nonzero',
  };
  const path = anchorsToPath(subs, solved.map(({ c }) => c.closed), frame ? { ...base, origin: frame } : like);
  return { path, subs, ats, misses };
}

/**
 * The spiro points `path` holds, given the kind of each and the anchor each
 * became. Null when `kinds` and `at` do not describe `path`: the counts
 * differ, an index is not a whole number, out of order or out of range, or a
 * subpath does not start on a point or an open subpath does not end on one.
 */
export function spiroContoursOf(
  path: PolygonPath,
  kinds: readonly SpiroKind[],
  at: readonly number[],
): SpiroContour[] | null {
  if (kinds.length !== at.length) return null;
  const { anchors, closed } = pathToAnchors(path);
  const contours: SpiroContour[] = [];
  let flat = 0;
  let k = 0;
  for (let s = 0; s < anchors.length; s++) {
    const sub = anchors[s];
    if (at[k] !== flat) return null;
    const points: SpiroPoint[] = [];
    while (k < at.length && at[k] < flat + sub.length) {
      if (!Number.isInteger(at[k])) return null;
      if (k > 0 && at[k] <= at[k - 1]) {
        // A closed contour's last point on its first anchor (`spiroToPath`).
        if (!(closed[s] && points.length > 1 && at[k] === flat)) return null;
        points.push({ x: sub[0].x, y: sub[0].y, kind: kinds[k] });
        k++;
        break;
      }
      const a = sub[at[k] - flat];
      points.push({ x: a.x, y: a.y, kind: kinds[k] });
      k++;
    }
    if (!closed[s] && at[k - 1] !== flat + sub.length - 1) return null;
    contours.push({ points, closed: closed[s] });
    flat += sub.length;
  }
  return k === at.length ? contours : null;
}

/** The straight-sided path through each contour's points: what an editor
 *  shows and moves in place of the curve. */
export function spiroControlPath(contours: readonly SpiroContour[]): PolygonPath {
  return anchorsToPath(
    contours.map((c) => c.points.map((p) => ({ x: p.x, y: p.y }))),
    contours.map((c) => c.closed),
  );
}

/** How far an anchor may sit from an old point and still be it: what rounding to a path's float32 coords can move one. */
const SAME_PLACE = 1e-3;

/** For each of `anchors`, the point of `old` it is, or undefined: the nearest pairs within {@link SAME_PLACE} first,
 *  in order where they tie, so no point is taken by an anchor while another sits closer to it. */
function matchPoints(anchors: readonly Point[], old: readonly SpiroPoint[]): (SpiroPoint | undefined)[] {
  const pairs: { a: number; p: number; d: number }[] = [];
  anchors.forEach((anchor, a) => old.forEach((point, p) => {
    const d = Math.hypot(anchor.x - point.x, anchor.y - point.y);
    if (d <= SAME_PLACE) pairs.push({ a, p, d });
  }));
  pairs.sort((x, y) => x.d - y.d);
  const matched = new Array<SpiroPoint | undefined>(anchors.length).fill(undefined);
  const claimed = new Set<number>();
  for (const { a, p } of pairs) {
    if (matched[a] || claimed.has(p)) continue;
    matched[a] = old[p];
    claimed.add(p);
  }
  return matched;
}

/** A one-sided kind names its side by the direction of travel, so a point its contour now runs through the other way
 *  swaps it. */
const TURNED: Partial<Record<SpiroKind, SpiroKind>> = { left: 'right', right: 'left' };

/** Each anchor of `control`'s kind, from the old point `origins` (as `editAnchorSetTracked` answered for an edit of
 *  `before`'s control path) say it came from; `fallback` for one the edit made or with no origin. Null when the origins
 *  do not count `control`'s anchors. */
function kindsByOrigin(
  control: PolygonPath, before: readonly SpiroContour[], origins: readonly (PointOrigin | null)[], fallback: SpiroKind,
  count: number,
): SpiroKind[] | null {
  const old = before.flatMap((c) => c.points);
  const from = anchorOriginsOf(spiroControlPath(before), control, origins);
  if (from.length !== count) return null;
  return from.map((o) => {
    const kind = o && !o.made ? old[o.a]?.kind : undefined;
    if (!kind) return fallback;
    return o!.reversed ? TURNED[kind] ?? kind : kind;
  });
}

/**
 * Read an edited control path back as contours: every anchor is a point.
 * Kinds follow from `before`, the contours the edit started from. With
 * `origins`, the edit's tracked origins over `before`'s control path, each
 * anchor takes the kind of the point it came from, a one-sided kind swapping
 * sides where its contour now runs the other way, and an anchor the edit made
 * takes `fallback`. Without them, point for point when the count is
 * unchanged, else by position, each old point giving its kind to one anchor
 * and points at one place giving theirs in order; an anchor left without a
 * point, an extra one at a shared place included, takes `fallback`. Handles
 * are ignored.
 */
export function spiroContoursFromControl(
  control: PolygonPath,
  before: readonly SpiroContour[],
  fallback: SpiroKind = 'smooth',
  origins?: readonly (PointOrigin | null)[],
): SpiroContour[] {
  const { anchors, closed } = pathToAnchors(control);
  const old = before.flatMap((c) => c.points);
  const flat = anchors.flat();
  const kinds = (origins && kindsByOrigin(control, before, origins, fallback, flat.length))
    ?? (flat.length === old.length ? old : matchPoints(flat, old)).map((p) => p?.kind ?? fallback);
  let i = 0;
  return anchors.map((sub, s) => ({
    closed: closed[s],
    points: sub.map((a) => ({ x: a.x, y: a.y, kind: kinds[i++] ?? fallback })),
  }));
}
