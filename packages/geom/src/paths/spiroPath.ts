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
   *  point that lands on its first, reached by a curve, names its first anchor. */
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
  // A closing point on the first one, reached by a curve, is read back folded into the
  // first anchor (`pathToAnchors`): fold it here, and name the first anchor for it.
  const last = anchors[anchors.length - 1];
  if (c.closed && at.length > 1 && at[at.length - 1] === anchors.length - 1 && last.inHandle
    && last.x === anchors[0].x && last.y === anchors[0].y) {
    anchors.pop();
    anchors[0].inHandle = last.inHandle;
    at[at.length - 1] = 0;
  }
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
  const at: number[] = [];
  let base = 0;
  for (const c of contours) {
    if (c.points.length === 0) continue;
    const written = contourAnchors(c, tol);
    subs.push(written.anchors);
    closed.push(c.closed);
    at.push(...written.at.map((i) => i + base));
    base += written.anchors.length;
  }
  return { path: anchorsToPath(subs, closed, options.like), at };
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
  if (kinds.length !== at.length || at.length === 0) return null;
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

const key = (x: number, y: number): string => `${Math.round(x * 1e3)},${Math.round(y * 1e3)}`;

/**
 * Read an edited control path back as contours: every anchor is a point.
 * Kinds follow from `before`, the contours the edit started from: point for
 * point when the count is unchanged, else by position, anchors at a place several
 * points shared taking their kinds in order, and an anchor that lands nowhere a
 * point was taking `fallback`. Handles are ignored.
 */
export function spiroContoursFromControl(
  control: PolygonPath,
  before: readonly SpiroContour[],
  fallback: SpiroKind = 'smooth',
): SpiroContour[] {
  const { anchors, closed } = pathToAnchors(control);
  const old = before.flatMap((c) => c.points);
  const count = anchors.reduce((n, sub) => n + sub.length, 0);
  const byPlace = new Map<string, SpiroKind[]>();
  for (const p of old) {
    const k = key(p.x, p.y);
    byPlace.set(k, [...(byPlace.get(k) ?? []), p.kind]);
  }
  const taken = new Map<string, number>();
  const kindAt = (x: number, y: number): SpiroKind => {
    const k = key(x, y);
    const kinds = byPlace.get(k);
    if (!kinds) return fallback;
    const n = taken.get(k) ?? 0;
    taken.set(k, n + 1);
    return kinds[Math.min(n, kinds.length - 1)];
  };
  let i = 0;
  return anchors.map((sub, s) => ({
    closed: closed[s],
    points: sub.map((a) => {
      const kind = count === old.length ? old[i].kind : kindAt(a.x, a.y);
      i++;
      return { x: a.x, y: a.y, kind };
    }),
  }));
}
