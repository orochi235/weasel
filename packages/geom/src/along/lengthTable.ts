import { IMPLICIT_ANCHOR } from '../tessellate/polyline';
import { segmentLength } from '../paths/segmentLength';
import { arcLookup, type ArcLookup } from './arcLookup';
import { segmentCoords } from './bezier';
import { lerp } from '../scalar';
import { lengthOf3 } from '../points';
import { lengthOf } from '../points2';

/** One subpath of a path in pen order: points joined by straight segments, or by curves where `controls` gives them.
 *  Read-only, as a table's lengths are measured from its runs once: a changed run takes a new `lengthTable`. */
export interface LengthRun {
  /** `dim` components per point. A closed run does not repeat its first point. */
  readonly points: ArrayLike<number>;
  /** Whether a closing edge runs from the last point back to the first. */
  readonly closed: boolean;
  /** Per point, the anchor before it, the anchor after it, and the arc-length
   *  fraction between them, as `Polyline` carries them. Absent, every point is
   *  an anchor, numbered on from the previous run's. */
  readonly anchorA?: ArrayLike<number>;
  readonly anchorB?: ArrayLike<number>;
  readonly anchorT?: ArrayLike<number>;
  /** A closed run's last anchor when it sat on the first point and was dropped, as `Polyline` carries it. */
  readonly closeAnchor?: number;
  /** The anchors dropped at a closed run's end, in authored order. */
  readonly closeAnchors?: readonly number[];
  /** Per segment, from point `i` to the next (a closed run's closing edge last), the control
   *  points of the curve between them, `dim` components each: one for a quadratic, two for a
   *  cubic; empty, null or absent where the segment is straight. `lengthTable` throws on any
   *  other count. A curved segment is measured by its exact arc length. */
  readonly controls?: readonly (ArrayLike<number> | null | undefined)[];
}

/** A stretch of a path between two pen-order lengths, `from` before `to`. */
export interface LengthSpan {
  from: number;
  to: number;
}

/** A path's arc length in pen order: subpaths in order, the lift between them covering no distance. */
export interface LengthTable<Dim extends 2 | 3 = 2 | 3> {
  /** Held by a table `lengthTable` built, and opaque. */
  readonly [INTERNALS]: object;
  readonly dim: Dim;
  readonly runs: readonly LengthRun[];
  /** Pen-order length, closing edges included. */
  readonly total: number;
  /** Where each run starts, `runs.length + 1` entries; the last is `total`. */
  readonly runStart: Float64Array;
  /** How many segments the path draws: per subpath, those between its anchors, a closed one's closing edge included,
   *  and one from a start no anchor of its own numbers, as a drawing command after `Z` leaves. */
  readonly segments: number;
  /** The point the runs' points are measured from, as `PolygonPath.origin` is: a point read off the table, by
   *  `pointAtLength` or any other query, plus this is in the path's own space. Absent is the zero point.
   *  `pathLengthTable` carries the path's. */
  readonly origin?: { readonly x: number; readonly y: number };
}

/** @internal What the queries read, kept off the public shape. */
export interface LengthTableInternals {
  /** Per run, the pen-order length at each point, then at the closing edge's end for a closed run. */
  cum: Float64Array[];
  /** Authored anchor positions and their lengths, both ascending. */
  bpAnchor: Float64Array;
  bpLength: Float64Array;
  /** The length at each segment's start in pen order, then at the last one's end: a pen lift covers no distance,
   *  so a run's end is the next one's start. */
  stations: Float64Array;
  /** Per run and segment, a curve's control points and arc lookup, filled on first query. */
  arcs: (SegmentArc | undefined)[][];
}

/** @internal A curved segment as flat control points, with its {@link ArcLookup}. */
export interface SegmentArc {
  coords: number[];
  lookup: ArcLookup;
}

// A symbol rather than a side table, so a spread copy of a table still answers.
const INTERNALS: unique symbol = Symbol('lengthTable.internals');

/**
 * The length table of `runs`, in `dim` components per point. `anchorSources`
 * (from `resolveCornersWithSources`) maps the anchors of a corner-expanded path
 * back to the authored ones, so anchor queries answer in authored numbering:
 * an anchor rounded into an arc sits at the arc's midpoint.
 */
export function lengthTable<Dim extends 2 | 3>(
  input: readonly LengthRun[], dim: Dim, anchorSources?: Uint32Array | null,
): LengthTable<Dim> {
  input.forEach(checkControls(dim));
  const runs = input.map((run) => ({
    ...run,
    points: Float64Array.from(run.points),
    controls: run.controls?.map((controls) => controls && Float64Array.from(controls)),
  }));
  const runStart = new Float64Array(runs.length + 1);
  const cum: Float64Array[] = [];
  let total = 0;
  runs.forEach((run, r) => {
    const c = runLengths(run, dim, total);
    cum.push(c);
    total = c[c.length - 1];
    runStart[r + 1] = total;
  });
  const anchors = anchorBreakpoints(runs, dim, cum, anchorSources ?? null);
  return {
    dim, runs, total, runStart, segments: anchors.stations.length - 1,
    [INTERNALS]: { cum, ...anchors, arcs: runs.map(() => []) },
  };
}

/** @internal Segment `i` of run `r` when it is a curve, with its arc lookup, built on first use; null when straight. */
export function segmentArc(t: LengthTable, r: number, i: number): SegmentArc | null {
  const ctl = t.runs[r].controls?.[i];
  if (!ctl || ctl.length === 0) return null;
  const arcs = tableInternals(t).arcs[r];
  let arc = arcs[i];
  if (!arc) {
    const coords = segmentCoords(t.runs[r].points, ctl, t.dim, i);
    arcs[i] = arc = { coords, lookup: arcLookup(coords, t.dim) };
  }
  return arc;
}

/** @internal */
export function tableInternals(t: LengthTable): LengthTableInternals {
  const hit = t[INTERNALS] as LengthTableInternals | undefined;
  if (!hit) throw new Error('LengthTable: not built by lengthTable(); build one with it rather than by hand');
  return hit;
}

/** The pen-order length at authored anchor position `anchor`; `3.5` is halfway
 *  along the segment from anchor 3 by length. Clamps to the path. */
export function lengthAtAnchor(t: LengthTable, anchor: number): number {
  if (Number.isNaN(anchor)) return NaN;
  const { bpAnchor, bpLength } = tableInternals(t);
  const n = bpAnchor.length;
  if (n === 0) return 0;
  if (anchor <= bpAnchor[0]) return bpLength[0];
  if (anchor >= bpAnchor[n - 1]) return bpLength[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (bpAnchor[mid] <= anchor) lo = mid;
    else hi = mid;
  }
  const span = bpAnchor[hi] - bpAnchor[lo];
  const f = span > 0 ? (anchor - bpAnchor[lo]) / span : 1;
  return lerp(bpLength[lo], bpLength[hi], f);
}

/** The authored anchor position at pen length `s`: the inverse of
 *  {@link lengthAtAnchor}. Where a pen lift puts two anchors at one length,
 *  the later. Clamps to the path. */
export function anchorAtLength(t: LengthTable, s: number): number {
  if (Number.isNaN(s)) return NaN;
  const { bpAnchor, bpLength } = tableInternals(t);
  const n = bpAnchor.length;
  if (n === 0) return 0;
  if (s < bpLength[0]) return bpAnchor[0];
  if (s >= bpLength[n - 1]) return bpAnchor[n - 1];
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (bpLength[mid] <= s) lo = mid;
    else hi = mid;
  }
  const f = (s - bpLength[lo]) / (bpLength[hi] - bpLength[lo]);
  return lerp(bpAnchor[lo], bpAnchor[hi], f);
}

/** The pen-order length at the start of subpath `subpath`; a fractional part
 *  goes that share of the way along it by length. Clamps to the path. */
export function lengthAtSubpath(t: LengthTable, subpath: number): number {
  if (Number.isNaN(subpath)) return NaN;
  const n = t.runs.length;
  const c = Math.min(Math.max(subpath, 0), n);
  const i = Math.floor(c);
  if (i >= n) return t.total;
  return t.runStart[i] + (c - i) * (t.runStart[i + 1] - t.runStart[i]);
}

/** The pen-order length at fraction `f` of the path's segments: each an equal
 *  share, gone along by length, a pen lift none. Clamps to the path. */
export function lengthAtSegmentFraction(t: LengthTable, f: number): number {
  if (Number.isNaN(f)) return NaN;
  const { stations } = tableInternals(t);
  const segments = stations.length - 1;
  if (segments === 0) return t.total;
  const s = Math.min(Math.max(f, 0), 1) * segments;
  const i = Math.min(Math.floor(s), segments - 1);
  return lerp(stations[i], stations[i + 1], s - i);
}

const checkControls = (dim: number) => (run: LengthRun, r: number): void => {
  run.controls?.forEach((ctl, i) => {
    const len = ctl?.length ?? 0;
    if (len !== 0 && len !== dim && len !== 2 * dim) {
      throw new RangeError(`lengthTable: run ${r} segment ${i} has ${len} control components; a curve takes ${dim} or ${2 * dim}`);
    }
  });
};

/** Whether `run`, of `n` points, has a closing edge: including a zero-length edge to a dropped anchor. */
const wraps = (run: LengthRun, n: number): boolean =>
  run.closed && (n >= 2 || (n === 1 && ((run.controls?.[0]?.length ?? 0) > 0 || droppedAnchors(run, n).length > 0)));

function runLengths(run: LengthRun, dim: 2 | 3, base: number): Float64Array {
  const p = run.points;
  const n = Math.floor(p.length / dim);
  const wrap = wraps(run, n);
  const c = new Float64Array(Math.max(n + (wrap ? 1 : 0), 1));
  c[0] = base;
  for (let i = 1; i < c.length; i++) {
    const ctl = run.controls?.[i - 1];
    if (ctl && ctl.length > 0) {
      // A segment whose coordinates are not finite, curved or straight, covers no distance.
      const len = segmentLength(segmentCoords(p, ctl, dim, i - 1), dim);
      c[i] = c[i - 1] + (Number.isFinite(len) ? len : 0);
      continue;
    }
    const a = (i - 1) * dim;
    const b = (i % n) * dim;
    const len = dim === 2
      ? lengthOf(p[b] - p[a], p[b + 1] - p[a + 1])
      : lengthOf3(p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]);
    c[i] = c[i - 1] + (Number.isFinite(len) ? len : 0);
  }
  return c;
}

/** Per run, its anchor-aligned points as (expanded anchor, length) pairs, then
 *  folded into authored numbering. */
function anchorBreakpoints(
  runs: readonly LengthRun[], dim: number, cum: readonly Float64Array[], sources: Uint32Array | null,
): Omit<LengthTableInternals, 'cum' | 'arcs'> {
  const ids: number[] = [];
  const lens: number[] = [];
  const stations = [0];
  let next = 0;
  let floor = -Infinity;
  runs.forEach((run, r) => {
    const n = Math.floor(run.points.length / dim);
    const c = cum[r];
    const raw = expandedBreaks(run, n, c, next);
    next = anchorAfter(run, n, next);
    const folded = foldToAuthored(raw, sources, wraps(run, n));
    if (folded.ids.length === 0) {
      addStations(stations, run, folded.lens, c);
      return;
    }
    // A subpath a drawing command opens after Z starts on the closed one's first anchor, and has no id of its own
    // there: held at the anchor the run before ended on, so the ids stay ascending.
    for (let k = 0; k < folded.ids.length && folded.ids[k] < floor; k++) folded.ids[k] = floor;
    let last = folded.ids[folded.ids.length - 1];
    const close = droppedAnchors(run, n).at(-1);
    const hasClosingEndpoint = close !== undefined && last === (sources?.[close] ?? close);
    if (wraps(run, n) && !hasClosingEndpoint) {
      last += 1;
      folded.ids.push(last);
      folded.lens.push(c[c.length - 1]);
    }
    addStations(stations, run, folded.lens, c);
    floor = last;
    for (let i = 0; i < folded.ids.length; i++) {
      ids.push(folded.ids[i]);
      lens.push(folded.lens[i]);
    }
  });
  return { bpAnchor: Float64Array.from(ids), bpLength: Float64Array.from(lens), stations: Float64Array.from(stations) };
}

/** Append to `stations`, which ends where `run` starts, the length at the end of each of its segments: `breaks`, its
 *  anchors' lengths, joined to the run's own ends `c` where no anchor sits on them. */
function addStations(stations: number[], run: LengthRun, breaks: readonly number[], c: Float64Array): void {
  if (c.length < 2 && breaks.length < 2) return;
  const startsOnAnchor = breaks[0] <= c[0] && run.anchorA?.[0] !== IMPLICIT_ANCHOR;
  const ends = breaks.slice(startsOnAnchor ? 1 : 0);
  const end = c[c.length - 1];
  if (ends.length === 0 || ends[ends.length - 1] < end) {
    // A closed run's last anchor inside the corner that rounds its start still ends the segment that closes it.
    if (run.closed && ends.length > 0) ends[ends.length - 1] = end;
    else ends.push(end);
  }
  for (const at of ends) stations.push(at);
}

/** The first anchor a run after `run` numbers its points from when it names none, `next` being the one `run` had. */
function anchorAfter(run: LengthRun, n: number, next: number): number {
  const { anchorA: A, anchorB: B } = run;
  const closeAnchor = droppedAnchors(run, n).reduce((last, id) => Math.max(last, id), -1);
  if (!A || !B) return Math.max(next + n, closeAnchor + 1);
  let last = Math.max(next - 1, closeAnchor);
  for (let i = 0; i < n; i++) if (B[i] !== IMPLICIT_ANCHOR) last = Math.max(last, B[i]);
  return last + 1;
}

function expandedBreaks(run: LengthRun, n: number, c: Float64Array, next: number): { ids: number[]; lens: number[] } {
  const ids: number[] = [];
  const lens: number[] = [];
  const { anchorA: A, anchorB: B } = run;
  if (!A || !B) {
    for (let i = 0; i < n; i++) { ids.push(next + i); lens.push(c[i]); }
  } else {
    for (let i = 0; i < n; i++) {
      // A path's implicit start is no authored anchor, so the table has no position for it.
      if (A[i] === B[i] && A[i] !== IMPLICIT_ANCHOR) { ids.push(A[i]); lens.push(c[i]); }
    }
  }
  for (const dropped of droppedAnchors(run, n)) {
    ids.push(dropped);
    lens.push(c[c.length - 1]);
  }
  return { ids, lens };
}

/**
 * The anchor a closed run's closing edge ends at when that anchor was dropped
 * as a duplicate of the first point: `closeAnchor`, else the anchor the last
 * point is heading toward. `undefined` when none was dropped, so the edge
 * ends at the run's first anchor. `dim` is the run's components per point.
 */
export function closingAnchor(run: LengthRun, dim: 2 | 3 = 2): number | undefined {
  return droppedAnchors(run, Math.floor(run.points.length / dim))[0];
}

function droppedAnchors(run: LengthRun, n: number): readonly number[] {
  const { anchorA: A, anchorB: B } = run;
  if (!run.closed || n === 0) return [];
  if (run.closeAnchors) return run.closeAnchors;
  if (run.closeAnchor !== undefined) return [run.closeAnchor];
  return A && B && A[n - 1] !== B[n - 1] ? [B[n - 1]] : [];
}

function foldToAuthored(
  raw: { ids: number[]; lens: number[] }, sources: Uint32Array | null, closed: boolean,
): { ids: number[]; lens: number[] } {
  const ids: number[] = [];
  const lens: number[] = [];
  let lo = 0;
  let hi = 0;
  const flush = () => { if (ids.length > lens.length) lens.push((lo + hi) / 2); };
  for (let i = 0; i < raw.ids.length; i++) {
    const id = sources ? (sources[raw.ids[i]] ?? raw.ids[i]) : raw.ids[i];
    const len = raw.lens[i];
    // A closed run's first anchor stays at its start; the arc rounding it is drawn last, so it joins the closing edge.
    if (closed && ids.length > 0 && id === ids[0]) continue;
    if (ids.length > 0 && id === ids[ids.length - 1]) { hi = len; continue; }
    flush();
    ids.push(id);
    lo = len;
    hi = len;
  }
  flush();
  return { ids, lens };
}
