/**
 * Resample: a path's anchors spread evenly along it by arc length, and its
 * curves refitted through them.
 */
import type { PolygonPath } from '../path';
import { nearestOnCubic, nearestOnSegment, type CurveNearest } from '../nearest';
import { isAnchorSmooth, isOneAnchorLoop, pathToAnchors, type PenAnchor } from './anchors';
import { heldBy, pointOn, writeTrackedAnchors, type PointOrigin } from './anchorOrigins';
import { fitTolerance, keepCorner } from './fitRun';
import { arcRun, type ArcRun } from './arcRun';
import { lerp } from '../scalar';
import { cubicPointAt, type Point } from './cubicMath';
import { fitCubicWithTangents } from './schneiderFit';
import { cornerTrims } from './refitCorners';

/** Options for {@link resamplePath}. */
export interface ResamplePathOptions {
  /** Target anchor count across all subpaths, capped at 10,000. Defaults to the
   *  source count for an omitted or nonfinite value. Ignored when positive
   *  `spacing` is given. Fixed corners, open ends, and subpaths with no
   *  segments are kept even above the cap, and tolerance can add anchors. */
  count?: number;
  /** Target distance in path units between neighboring anchors. Each run
   *  between fixed anchors is cut into the nearest whole number of equal
   *  pieces. A request above 10,000 uses the same capped target as `count`. */
  spacing?: number;
  /** Keep every corner anchor (`isAnchorSmooth` false) where it is, with its
   *  corner, and resample the runs between. Default `true`. Open ends are
   *  kept either way. */
  keepCorners?: boolean;
  /** How far the result may stray from the original, in path units. A piece
   *  that cannot follow the original this closely is split, at an original
   *  anchor where the path turns if one lies inside it and else in half, so
   *  the result can hold more anchors than `count` asks for. Default 0.5. */
  tolerance?: number;
}

const FIT_SAMPLES = 16;
const MAX_ANCHORS = 10_000;

/** A run between two fixed anchors, as the arc-length measure over it. */
interface Span {
  run: ArcRun;
  pieces: number;
  start: number;
  /** How far along the run from each end a corner there cuts: no new anchor goes inside. */
  reserve: [number, number];
}

/** The length of `span` its stations spread over, outside the legs its corners cut. */
const freeLength = (span: Span): number => Math.max(0, span.run.length - span.reserve[0] - span.reserve[1]);

/**
 * `path` with its anchors spread evenly along each run between fixed anchors
 * ({@link ResamplePathOptions}), each new anchor heading the way the original
 * does there. Anchors that were smooth stay smooth, and the curves between
 * are fitted to the original. A closed subpath with no fixed anchor keeps
 * its first one as the place the even spacing starts from. Fill rules carry
 * over.
 */
export function resamplePath(path: PolygonPath, opts: ResamplePathOptions = {}): PolygonPath {
  return resamplePathTracked(path, opts).path;
}

/** Resample a path and keep the original arc-length position of each new anchor. */
export function resamplePathTracked(
  path: PolygonPath, opts: ResamplePathOptions = {},
): { path: PolygonPath; origins: (PointOrigin | null)[] } {
  const { anchors, closed } = pathToAnchors(path);
  const keepCorners = opts.keepCorners ?? true;
  const tol = fitTolerance(opts.tolerance);
  const trimsBySub = anchors.map((sub, s) => cornerTrims(sub, closed[s]));
  const fixedBySub = anchors.map((sub, s) => fixedAnchors(sub, closed[s], keepCorners, trimsBySub[s].clamped));
  const spansBySub = anchors.map((sub, s) => spansOf(sub, closed[s], fixedBySub[s], trimsBySub[s].trim));
  const segmented = anchors.map((sub, s) => hasSegment(sub, closed[s]));
  allocate(spansBySub, fixedBySub, opts, anchors, closed, segmented);

  const out: PenAnchor[][] = [];
  const sources = heldBy(path, { anchors, closed });
  const held: (ReturnType<typeof heldBy>[number][number] | undefined)[] = [];
  const placements: (PointOrigin | null)[] = [];
  anchors.forEach((sub, s) => {
    const source = sources[s];
    const point = (index: number, side: 'leaving' | 'arriving') => {
      const entry = source[index % sub.length];
      const p = pointOn(entry, side);
      return p >= 0 ? p : entry.pen ?? -1;
    };
    // Only a start before the first command has neither a stored point nor a pen's.
    const fallback = source.find((entry) => entry.point >= 0)?.point ?? source[0]?.closing ?? -1;
    const keep = (index: number) => {
      const entry = source[index % sub.length];
      held.push(entry);
      const a = entry.point >= 0 ? entry.point : entry.pen ?? fallback;
      placements.push(a < 0 ? null : { a, b: a, t: 0, ...(entry.point < 0 ? { made: true } : {}) });
    };
    if (!segmented[s]) {
      sub.forEach((_, index) => keep(index));
      out.push(sub);
      return;
    }
    const fixed = fixedBySub[s];
    const first = sub[fixed[0]];
    const result: PenAnchor[] = [{ x: first.x, y: first.y }];
    keepCorner(result[0], first);
    keep(fixed[0]);
    spansBySub[s].forEach((span, k) => {
      const closing = closed[s] && k === spansBySub[s].length - 1;
      appendSpan(span, tol, result, closing, (station, last) => {
        if (last) {
          keep(fixed[k + 1]);
          return;
        }
        const { joints, length } = span.run;
        const index = firstAbove(joints, station);
        const from = joints[index - 1] ?? 0;
        const to = joints[index] ?? length;
        if (index > 0 && station === from) {
          keep(span.start + index);
          return;
        }
        const left = point(span.start + index, 'leaving');
        const right = point(span.start + index + 1, 'arriving');
        const a = left >= 0 ? left : right >= 0 ? right : fallback;
        const b = right >= 0 ? right : a;
        held.push(undefined);
        placements.push(a < 0 ? null : { a, b, t: to > from ? (station - from) / (to - from) : 0, made: true });
      });
      if (!closing) keepCorner(result[result.length - 1], sub[fixed[k + 1]]);
    });
    out.push(result);
  });
  return writeTrackedAnchors(path, { anchors: out, closed }, held, placements);
}

/** Indices of the anchors of `sub` that stay where they are, ascending: open
 *  ends, corners when kept, and the far end of a segment that clamps a kept
 *  corner's cut, so the cut keeps its length. */
function fixedAnchors(sub: readonly PenAnchor[], closed: boolean, keepCorners: boolean, clamped: readonly boolean[]): number[] {
  const n = sub.length;
  const fixed = new Set<number>();
  if (!closed && n > 0) {
    fixed.add(0);
    fixed.add(n - 1);
  }
  if (keepCorners) sub.forEach((a, i) => { if (!isAnchorSmooth(a)) fixed.add(i); });
  if (fixed.size === 0 && n > 0) fixed.add(0);
  for (let pass = 0; pass < 2; pass++) {
    clamped.forEach((c, k) => {
      const next = (k + 1) % n;
      if (c && (fixed.has(k) || fixed.has(next))) fixed.add(k).add(next);
    });
  }
  return [...fixed].sort((a, b) => a - b);
}

/** Whether `sub` has a segment to resample: two anchors, or one looping back to itself. */
const hasSegment = (sub: readonly PenAnchor[], closed: boolean): boolean => sub.length > 1 || isOneAnchorLoop(sub, closed);

function spansOf(sub: readonly PenAnchor[], closed: boolean, fixed: number[], trim: readonly number[]): Span[] {
  if (!hasSegment(sub, closed)) return [];
  const n = sub.length;
  const stops = closed ? [...fixed, fixed[0] + n] : fixed;
  const spans: Span[] = [];
  for (let k = 0; k + 1 < stops.length; k++) {
    const reserve: [number, number] = [trim[stops[k] % n] ?? 0, trim[stops[k + 1] % n] ?? 0];
    spans.push({ run: arcRun(sub, stops[k], stops[k + 1]), pieces: 1, start: stops[k], reserve });
  }
  return spans;
}

/** How many equal pieces each span is cut into. */
function allocate(
  spansBySub: Span[][], fixedBySub: number[][], opts: ResamplePathOptions, anchors: PenAnchor[][], closed: boolean[], segmented: boolean[],
): void {
  const spans = spansBySub.flat();
  let asked = opts.count;
  if (opts.spacing !== undefined && opts.spacing > 0) {
    const pieces = spansBySub.map((sub) => sub.map((span) => Math.max(1, Math.round(freeLength(span) / opts.spacing!))));
    if (anchorsPlaced(pieces, anchors, closed, segmented) <= MAX_ANCHORS) {
      spansBySub.forEach((sub, s) => sub.forEach((span, k) => { span.pieces = pieces[s][k]; }));
      return;
    }
    asked = MAX_ANCHORS;
  }
  const count = Math.min(
    Number.isFinite(asked) ? Math.floor(asked!) : anchors.reduce((n, sub) => n + sub.length, 0),
    MAX_ANCHORS,
  );
  const fixedCount = fixedBySub.reduce((n, f, s) => n + (segmented[s] ? f.length : anchors[s].length), 0);
  const free = count - fixedCount;
  const total = spans.reduce((n, span) => n + freeLength(span), 0);
  if (free <= 0 || total === 0) return;
  // Largest remainder: whole shares first, then the leftover anchors to the
  // spans that lost the most to rounding down.
  const shares = spans.map((span) => (free * freeLength(span)) / total);
  spans.forEach((span, i) => { span.pieces = 1 + Math.floor(shares[i]); });
  let left = free - spans.reduce((n, span) => n + span.pieces - 1, 0);
  const order = shares.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r);
  for (let k = 0; left > 0 && k < order.length; k++, left--) spans[order[k].i].pieces++;
}

/** How many anchors cutting each subpath's spans into `pieces` writes: a
 *  closed subpath one per piece, an open one a piece more, and a subpath too
 *  short to resample its own. */
function anchorsPlaced(pieces: number[][], anchors: PenAnchor[][], closed: boolean[], segmented: boolean[]): number {
  return anchors.reduce((n, sub, s) => {
    if (!segmented[s]) return n + sub.length;
    return n + pieces[s].reduce((m, k) => m + k, 0) + (closed[s] ? 0 : 1);
  }, 0);
}

/** Cut `span` into its pieces, fit each, and append the anchors after the
 *  first to `out`. `closing` folds the final anchor into `out[0]`. */
interface FittedPiece {
  c1?: Point;
  c2?: Point;
  end: Point;
  station: number;
}

function appendSpan(
  span: Span, tol: number, out: PenAnchor[], closing: boolean, place: (station: number, last: boolean) => void,
): void {
  const pieces: FittedPiece[] = [];
  const { run, reserve: [r0, r1] } = span;
  const room = freeLength(span);
  const count = room > 0 ? span.pieces : 1;
  const station = (j: number) => (j === 0 ? 0 : j === count ? run.length : r0 + (room * j) / count);
  const keep = { lo: r0, hi: run.length - r1 };
  for (let j = 0; j < count; j++) fitPiece(run, station(j), station(j + 1), tol, keep, pieces);
  pieces.forEach((piece, i) => {
    const prev = out[out.length - 1];
    if (piece.c1) prev.outHandle = piece.c1;
    if (closing && i === pieces.length - 1) {
      if (piece.c2) out[0].inHandle = piece.c2;
      return;
    }
    place(piece.station, i === pieces.length - 1);
    out.push(piece.c2 ? { x: piece.end.x, y: piece.end.y, inHandle: piece.c2 } : { x: piece.end.x, y: piece.end.y });
  });
}

/** Fit the stretch `[s0, s1]` of `run`, splitting it while one cubic strays
 *  past `tol`. It is checked at evenly spaced points and at every original
 *  anchor inside it, so a short feature between two even points still counts. */
function fitPiece(run: ArcRun, s0: number, s1: number, tol: number, keep: Splittable, out: FittedPiece[]): void {
  const at = [...Array.from({ length: FIT_SAMPLES + 1 }, (_, i) => i / FIT_SAMPLES), ...jointsIn(run, s0, s1)]
    .sort((a, b) => a - b);
  const samples = at.map((u) => run.pointAt(lerp(s0, s1, u)));
  const a = samples[0];
  const e = samples[samples.length - 1];
  const tStart = run.headingAt(s0);
  const into = run.headingAt(s1, true);
  if (!run.hasCurve(s0, s1) && headsAlong(tStart, a, e) && headsAlong(into, a, e)
    && withinInOrder(samples, (p) => nearestOnSegment(p.x, p.y, a.x, a.y, e.x, e.y),
      (t) => ({ x: lerp(a.x, e.x, t), y: lerp(a.y, e.y, t) }), tol)) {
    out.push({ end: e, station: s1 });
    return;
  }
  const { cp1, cp2 } = fitCubicWithTangents(samples, tStart, { x: -into.x, y: -into.y }, { params: at, passes: 3 });
  if (withinInOrder(
    samples, (p) => nearestOnCubic(p.x, p.y, a.x, a.y, cp1.x, cp1.y, cp2.x, cp2.y, e.x, e.y),
    (t) => cubicPointAt(a, cp1, cp2, e, t), tol,
  )) {
    out.push({ c1: cp1, c2: cp2, end: e, station: s1 });
    return;
  }
  // No longer than the tolerance, the chord alone holds the piece, a cusp inside a cubic included.
  const cut = s1 - s0 > tol ? splitAt(run, Math.max(s0, keep.lo), Math.min(s1, keep.hi)) : null;
  if (cut === null) {
    out.push({ end: e, station: s1 });
    return;
  }
  fitPiece(run, s0, cut, tol, keep, out);
  fitPiece(run, cut, s1, tol, keep, out);
}

/** Where along a run a split may fall: outside the legs its end corners cut. */
interface Splittable { lo: number; hi: number }

/** Where a piece that misses is split, within `[s0, s1]`: at the original
 *  anchor inside it where the path turns nearest its middle, which halving
 *  never lands on and where a split is exact, else at its middle. Null when
 *  neither lies strictly inside. */
function splitAt(run: ArcRun, s0: number, s1: number): number | null {
  const mid = (s0 + s1) / 2;
  let cut = mid;
  const { joints } = run;
  for (let i = firstAbove(joints, s0); i < joints.length && joints[i] < s1; i++) {
    const j = joints[i];
    const before = run.headingAt(j, true), after = run.headingAt(j);
    const turns = before.x * after.x + before.y * after.y < 1 - 1e-9;
    if (turns && (cut === mid || Math.abs(j - mid) < Math.abs(cut - mid))) cut = j;
  }
  return cut > s0 && cut < s1 ? cut : null;
}

/** Where `run`'s original anchors fall strictly inside `[s0, s1]`, as fractions of it. */
function jointsIn(run: ArcRun, s0: number, s1: number): number[] {
  const span = s1 - s0;
  if (span <= 0) return [];
  const { joints } = run;
  const out: number[] = [];
  for (let i = firstAbove(joints, s0); i < joints.length && joints[i] < s1; i++) out.push((joints[i] - s0) / span);
  return out;
}

/** The index of the first of the ascending `sorted` above `s`: a piece of a long span reads only its own joints. */
function firstAbove(sorted: readonly number[], s: number): number {
  let lo = 0, hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (sorted[mid] > s) hi = mid; else lo = mid + 1;
  }
  return lo;
}

/** Whether `heading` runs along the chord `a`→`e`, so a straight piece there
 *  keeps the original's direction at its ends. */
function headsAlong(heading: Point, a: Point, e: Point): boolean {
  const len = Math.hypot(e.x - a.x, e.y - a.y);
  if (len === 0) return true;
  return (heading.x * (e.x - a.x) + heading.y * (e.y - a.y)) / len > 1 - 1e-6;
}

function withinInOrder(
  samples: readonly Point[], nearest: (p: Point) => CurveNearest, pointAt: (t: number) => Point, tol: number,
): boolean {
  let reached = 0;
  for (let i = 1; i < samples.length - 1; i++) {
    const sample = samples[i];
    const hit = nearest(sample);
    if (hit.distance > tol) return false;
    if (hit.t < reached) {
      const point = pointAt(reached);
      if (Math.hypot(point.x - sample.x, point.y - sample.y) > tol) return false;
    } else reached = hit.t;
  }
  return true;
}
