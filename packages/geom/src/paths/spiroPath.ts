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
import { solveSpiro, type SpiroKind, type SpiroPoint } from './spiro';

/** One subpath of a spiro curve: its points, and whether it closes. */
export interface SpiroContour {
  points: SpiroPoint[];
  closed: boolean;
}

/** A spiro curve written as a cubic path, with the anchor each point became. */
export interface SpiroPath {
  path: PolygonPath;
  /** The flat anchor index of each point, in contour order. A closed contour's last
   *  point that lands on its first as the path stores it, reached by a curve, names its
   *  first anchor. */
  at: number[];
}

/** Options for {@link spiroToPath}. */
export interface SpiroToPathOptions {
  /** The furthest a cubic may stray from its spiral, as a fraction of that
   *  segment's arc length: positive and finite, or `RangeError`. Default `1e-4`.
   *  A segment that would need more than 1024 cubics stops there, with a warning. */
  tolerance?: number;
  /** The path being reshaped, whose fill rules the result keeps. */
  like?: PolygonPath;
}

/** Counts tried one by one before jumping ahead by the error's rate of fall. */
const STEPPED_PIECES = 16;
/** The most pieces one segment is split into; past it the tolerance is missed with a warning. */
const MAX_PIECES = 1024;

interface Piece { end: EulerSegment; c1: { x: number; y: number }; c2: { x: number; y: number } }

/** `spiral` as `m` equal pieces, and the furthest any strays from its spiral. */
function piecesOf(spiral: EulerSegment, m: number): { pieces: Piece[]; worst: number } {
  const pieces: Piece[] = [];
  let worst = 0;
  for (let j = 0; j < m; j++) {
    const piece = m === 1 ? spiral : subEulerSegment(spiral, j / m, (j + 1) / m);
    const { c1, c2 } = eulerSegmentCubic(piece);
    pieces.push({ end: piece, c1, c2 });
    worst = Math.max(worst, eulerCubicError(piece, c1, c2));
  }
  return { pieces, worst };
}

/** `spiral` as the fewest equal pieces whose cubics all stay within `tol`,
 *  counted one by one to 16 and estimated past it. */
function cubicPieces(spiral: EulerSegment, tol: number): Piece[] {
  const limit = tol * spiral.length;
  let m = 1;
  let best = piecesOf(spiral, m);
  while (best.worst > limit && m < MAX_PIECES) {
    // Past the stepped counts the error falls about as m⁻⁴: jump to the count that predicts.
    const next = m < STEPPED_PIECES ? m + 1 : Math.ceil(m * Math.max(1.1, (best.worst / limit) ** 0.25));
    m = Math.min(MAX_PIECES, next);
    best = piecesOf(spiral, m);
  }
  if (best.worst > limit) {
    console.warn(`spiroToPath: a segment strays ${best.worst / spiral.length} of its length at ${MAX_PIECES} pieces, past the tolerance ${tol}`);
  }
  return best.pieces;
}

function contourAnchors(c: SpiroContour, tol: number): { anchors: PenAnchor[]; at: number[] } {
  const anchors: PenAnchor[] = [];
  const at: number[] = [];
  const segments = solveSpiro(c.points, c.closed);
  // The handle the last piece of a segment arrives with, for the point after it.
  let arriving: { x: number; y: number } | null = null;
  c.points.forEach((p, i) => {
    at.push(anchors.length);
    anchors.push({ x: p.x, y: p.y, ...(arriving ? { inHandle: arriving } : {}) });
    arriving = null;
    const spiral = segments[i]?.spiral;
    if (!spiral) return;
    const pieces = cubicPieces(spiral, tol);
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
  const subs: PenAnchor[][] = [];
  const closed: boolean[] = [];
  const ats: number[][] = [];
  for (const c of contours) {
    if (c.points.length === 0) continue;
    const written = contourAnchors(c, tol);
    subs.push(written.anchors);
    closed.push(c.closed);
    ats.push(written.at);
  }
  const path = anchorsToPath(subs, closed, options.like);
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

/**
 * The spiro points `path` holds, given the kind of each and the anchor each
 * became. Null when `kinds` and `at` do not describe `path`: the counts
 * differ, an index is not a whole number, out of order or out of range, or a
 * subpath does not start on a point.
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
