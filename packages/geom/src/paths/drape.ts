/**
 * Drape over an anchor set: how strongly an edit to some anchors
 * carries to the anchors near them, by distance measured along the path.
 *
 * Distance is arc length along the drawn curve, not a straight line, so two
 * anchors that sit close across a gap in a shape are as far apart as the
 * path between them. A `scale` measures it in screen pixels under a view's
 * zoom, per axis.
 */
import type { AnchorSet } from './anchorEdits';
import type { PenAnchor } from './anchors';
import { cubicPointAt, type Point } from './cubicMath';
import { lerpPoint } from '../points2';
import { lerp } from '../scalar';
import { drapeGeometry, type DrawnSegment } from './drapeGeometry';

/** How influence fades from 1 at a selected anchor to 0 at the radius:
 *  `smooth` eases out and in, `linear` falls evenly, `sharp` drops fast and
 *  tails off. */
export type DrapeFalloff = 'smooth' | 'linear' | 'sharp';

/**
 * The weight `falloff` gives a point `distance` from the selection, for a
 * radius of `radius`: 1 at distance 0, 0 at the radius and beyond.
 */
export function drapeFalloff(falloff: DrapeFalloff, distance: number, radius: number): number {
  if (!(radius > 0) || distance >= radius) return 0;
  if (distance <= 0) return 1;
  const u = distance / radius;
  switch (falloff) {
    case 'linear': return 1 - u;
    case 'sharp': return (1 - u) * (1 - u);
    case 'smooth': return 0.5 + 0.5 * Math.cos(Math.PI * u);
  }
}

/** Arc length along one editable segment, sampled in drawing order. */
export interface SegmentMeasure {
  /** Arc length from the subpath's start to each sample; sample `i` is at
   *  parameter `i / (lengths.length - 1)`. For cut corners, the outgoing half-cut,
   *  trimmed run, and incoming half-cut each occupy one third of that range. */
  lengths: Float64Array;
  /** For a segment measured in three parts, where its trimmed run starts and ends in the parameter of the segment
   *  before its corners are cut. */
  cutSpan?: readonly [number, number];
}

/** Arc lengths along one subpath, as {@link measureAnchorPath} takes them. */
export interface AnchorSubpathMeasure {
  closed: boolean;
  /** Flat index of the subpath's first anchor. */
  first: number;
  /** Arc length from the subpath's start to each anchor. */
  at: Float64Array;
  /** Total length, the closing segment included on a closed subpath. */
  length: number;
  /** Segment `i` runs from anchor `i` to anchor `i + 1`, wrapping on a closed subpath. */
  segments: SegmentMeasure[];
}

/** Arc lengths along every subpath of an anchor set, as
 *  {@link measureAnchorPath} takes them. Read it with
 *  {@link drapeWeights} and {@link drapeBand}. */
export interface AnchorPathMeasure {
  readonly subpaths: readonly AnchorSubpathMeasure[];
}

/** Options for {@link measureAnchorPath}. */
export interface MeasureAnchorPathOptions {
  /** Per-axis factor applied before measuring — a view's scale, to measure in
   *  screen pixels. Default 1 on both axes. */
  scale?: { x: number; y: number };
  /** Samples taken along each curved segment. Default 24; at least 2. A count that is not a finite number throws a
   *  `RangeError`. */
  samples?: number;
}

/** Samples along a curved segment, measured or drawn, unless told otherwise. */
const DEFAULT_SAMPLES = 24;

/** The control points of segment `i` of `sub`, or null past its last segment. */
function segmentControls(sub: readonly PenAnchor[], closed: boolean, i: number): [Point, Point, Point, Point] | null {
  const n = sub.length;
  if (i >= n - 1 && !(closed && i === n - 1)) return null;
  const a = sub[i]!;
  const b = sub[(i + 1) % n]!;
  return [a, a.outHandle ?? a, b.inHandle ?? b, b];
}

function isStraight(c: readonly Point[]): boolean {
  return c[1].x === c[0].x && c[1].y === c[0].y && c[2].x === c[3].x && c[2].y === c[3].y;
}

/** `x` between the ends of `[a, b]` as a fraction, 0 where they meet. */
const within = (x: number, a: number, b: number): number => (b > a ? (x - a) / (b - a) : 0);

/** The point a third-by-third parameter `t` names on a cut segment (`SegmentMeasure.lengths`). */
function sampleParts({ parts }: DrawnSegment, t: number): Point {
  const part = Math.min(2, Math.floor(t * 3));
  return parts[part]!(t * 3 - part);
}

/** The point drawn for parameter `u` of the segment before its corners are cut: one a cut removes is
 *  drawn as far along that half-cut as `u` is along what it removes. */
function drawnAt({ parts, span: [from, to] }: DrawnSegment, u: number): Point {
  if (u < from) return parts[0](within(u, 0, from));
  return u > to ? parts[2](within(u, to, 1)) : parts[1](within(u, from, to));
}

/** The parameter, before corners are cut, that parameter `t` of a measured segment stands for. */
function bareParam(cutSpan: SegmentMeasure['cutSpan'], t: number): number {
  if (!cutSpan) return t;
  const [from, to] = cutSpan;
  if (t <= 1 / 3) return lerp(0, from, 3 * t);
  return t < 2 / 3 ? lerp(from, to, 3 * t - 1) : lerp(to, 1, 3 * t - 2);
}

/** The parameter of a measured segment that stands for `u`, its parameter before corners are cut. */
function measuredParam(cutSpan: SegmentMeasure['cutSpan'], u: number): number {
  if (!cutSpan) return u;
  const [from, to] = cutSpan;
  if (u < from) return within(u, 0, from) / 3;
  return u > to ? (2 + within(u, to, 1)) / 3 : (1 + within(u, from, to)) / 3;
}

/** Measure the arc length along every subpath of `set`. */
export function measureAnchorPath(set: AnchorSet, opts: MeasureAnchorPathOptions = {}): AnchorPathMeasure {
  const sx = opts.scale?.x ?? 1;
  const sy = opts.scale?.y ?? 1;
  if (opts.samples !== undefined && !Number.isFinite(opts.samples)) {
    throw new RangeError(`measureAnchorPath: samples must be a finite number, got ${opts.samples}`);
  }
  const samples = Math.max(2, Math.round(opts.samples ?? DEFAULT_SAMPLES));
  const subpaths: AnchorSubpathMeasure[] = [];
  const drawn = drapeGeometry(set);
  let first = 0;
  set.anchors.forEach((sub, s) => {
    const closed = set.closed[s] ?? false;
    const at = new Float64Array(sub.length);
    const segments: SegmentMeasure[] = [];
    let run = 0;
    for (let i = 0; ; i++) {
      const c = segmentControls(sub, closed, i);
      if (!c) break;
      at[i] = run;
      const parts = drawn?.[s]?.[i];
      const steps = parts ? 3 * samples : isStraight(c) ? 1 : samples;
      const lengths = new Float64Array(steps + 1);
      lengths[0] = run;
      let prev = parts ? sampleParts(parts, 0) : c[0];
      for (let k = 1; k <= steps; k++) {
        const t = k / steps;
        const p = parts ? sampleParts(parts, t) : steps === 1 ? c[3] : cubicPointAt(c[0], c[1], c[2], c[3], t);
        run += Math.hypot((p.x - prev.x) * sx, (p.y - prev.y) * sy);
        lengths[k] = run;
        prev = p;
      }
      segments.push(parts ? { lengths, cutSpan: parts.span } : { lengths });
    }
    // An open subpath's last anchor ends the last segment.
    if (!closed && sub.length > 0) at[sub.length - 1] = run;
    subpaths.push({ closed, first, at, length: run, segments });
    first += sub.length;
  });
  return { subpaths };
}

/** Arc lengths of the selected anchors on `sub`. */
function sourcesOn(sub: AnchorSubpathMeasure, selected: ReadonlySet<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < sub.at.length; i++) if (selected.has(sub.first + i)) out.push(sub.at[i]!);
  return out;
}

/** Nearest-source distances for positions visited in increasing order. */
function nearestSource(sub: AnchorSubpathMeasure, sources: readonly number[]): (s: number) => number {
  let next = 0;
  return (s) => {
    while (next < sources.length && sources[next]! < s) next++;
    const before = sources[next - 1] ?? (sub.closed ? sources.at(-1)! - sub.length : -Infinity);
    const after = sources[next] ?? (sub.closed ? sources[0]! + sub.length : Infinity);
    return Math.min(s - before, after - s);
  };
}

/**
 * How much of an edit to the `selected` anchors each anchor receives: 1 for
 * a selected anchor, the falloff of its distance along the path for one
 * within `radius` of the nearest selected anchor on its subpath. Anchors
 * that receive nothing are absent, as are anchors on a subpath with no
 * selected anchor.
 */
export function drapeWeights(
  measure: AnchorPathMeasure,
  selected: Iterable<number>,
  radius: number,
  falloff: DrapeFalloff,
): Map<number, number> {
  const sel = new Set(selected);
  const out = new Map<number, number>();
  for (const sub of measure.subpaths) {
    const sources = sourcesOn(sub, sel);
    if (sources.length === 0) continue;
    const distance = nearestSource(sub, sources);
    for (let i = 0; i < sub.at.length; i++) {
      const flat = sub.first + i;
      const w = sel.has(flat) ? 1 : drapeFalloff(falloff, distance(sub.at[i]!), radius);
      if (w > 0) out.set(flat, w);
    }
  }
  return out;
}

/**
 * The stretches of path within `radius` of the `selected` anchors, as world
 * polylines drawn on `set`. `measure` is of the set the distances are taken
 * on — the path as it was when the edit began — and `set` the geometry to
 * draw on, which must have the same anchors. A stretch crossing the seam of a
 * closed subpath comes back as one run.
 */
export function drapeBand(
  measure: AnchorPathMeasure,
  set: AnchorSet,
  selected: Iterable<number>,
  radius: number,
): Point[][] {
  if (!(radius > 0)) return [];
  const sel = new Set(selected);
  const runs: Point[][] = [];
  const drawn = drapeGeometry(set);
  measure.subpaths.forEach((sub, s) => {
    const sources = sourcesOn(sub, sel);
    const anchors = set.anchors[s];
    if (sources.length === 0 || !anchors) return;
    const reach = reachIntervals(sub, sources, radius);
    let interval = 0;
    const subRuns: Point[][] = [];
    let current: Point[] | null = null;
    let startsAtSeam = false;
    sub.segments.forEach((seg, i) => {
      const c = segmentControls(anchors, sub.closed, i);
      if (!c) return;
      const straight = isStraight(c);
      const bare = (t: number): Point => straight ? lerpPoint(c[0], c[3], t) : cubicPointAt(c[0], c[1], c[2], c[3], t);
      const parts = drawn?.[s]?.[i];
      // What was measured and what is drawn now may be cut differently; the segment before its cuts is common to both.
      const at = (t: number): Point => {
        const u = bareParam(seg.cutSpan, t);
        return parts ? drawnAt(parts, u) : bare(u);
      };
      const lo = seg.lengths[0]!, hi = seg.lengths.at(-1)!;
      while (interval < reach.length && reach[interval]![1] <= lo) interval++;
      const edges: number[] = [];
      for (let k = interval; k < reach.length && reach[k]![0] < hi; k++) {
        edges.push(...reach[k]!);
      }
      const ts = bandParams(seg, edges, straight, parts);
      for (let j = 1; j < ts.length; j++) {
        const len = lengthAt(seg.lengths, (ts[j - 1]! + ts[j]!) / 2);
        while (interval < reach.length && reach[interval]![1] <= len) interval++;
        if (!(interval < reach.length && reach[interval]![0] < len)) {
          if (current) subRuns.push(current);
          current = null;
          continue;
        }
        if (!current) {
          current = [at(ts[j - 1]!)];
          if (i === 0 && j === 1) startsAtSeam = true;
        }
        const p = at(ts[j]!);
        const last = current[current.length - 1]!;
        if (last.x !== p.x || last.y !== p.y) current.push(p);
      }
    });
    const endsAtSeam = current !== null;
    if (current) subRuns.push(current);
    // A closed subpath's last run and first run meet at its first anchor.
    if (sub.closed && startsAtSeam && endsAtSeam && subRuns.length > 1) {
      const head = subRuns.shift()!;
      for (let i = 1; i < head.length; i++) subRuns[subRuns.length - 1]!.push(head[i]!);
    }
    runs.push(...subRuns.filter((r) => r.length >= 2));
  });
  return runs;
}

/** Sorted open intervals of influence, with copies shifted across a closed seam. */
function reachIntervals(sub: AnchorSubpathMeasure, sources: readonly number[], radius: number): [number, number][] {
  const out: [number, number][] = [];
  const shifts = sub.closed ? [-sub.length, 0, sub.length] : [0];
  for (const shift of shifts) {
    for (const src of sources) {
      const lo = src + shift - radius, hi = src + shift + radius;
      const last = out.at(-1);
      if (last && lo < last[1]) last[1] = Math.max(last[1], hi);
      else out.push([lo, hi]);
    }
  }
  return out;
}

/** The parameters a band is drawn through on one segment: its ends, every reach edge inside it, and enough
 *  steps between to follow the curve and the cuts drawn now, which the measured segment may not have had. */
function bandParams({ lengths, cutSpan }: SegmentMeasure, edges: readonly number[], straight: boolean, drawn: DrawnSegment | undefined): number[] {
  const steps = lengths.length - 1;
  const n = straight ? 1 : Math.max(steps, DEFAULT_SAMPLES);
  const ts: number[] = [];
  for (let k = 0; k <= n; k++) ts.push(k / n);
  if (drawn) {
    const [from, to] = drawn.span;
    for (let k = 0; k <= DEFAULT_SAMPLES; k++) {
      const f = k / DEFAULT_SAMPLES;
      if (from > 0) ts.push(measuredParam(cutSpan, from * f));
      if (to < 1) ts.push(measuredParam(cutSpan, lerp(to, 1, f)));
    }
  }
  const lo = lengths[0]!, hi = lengths[steps]!;
  for (const e of edges) if (e > lo && e < hi) ts.push(paramAtLength(lengths, e));
  ts.sort((a, b) => a - b);
  return ts.filter((t, k) => k === 0 || t !== ts[k - 1]);
}

/** Arc length at parameter `t` of a measured segment, read off its samples. */
function lengthAt(lengths: Float64Array, t: number): number {
  const steps = lengths.length - 1;
  const x = t * steps;
  const k = Math.max(0, Math.min(steps - 1, Math.floor(x)));
  return lerp(lengths[k]!, lengths[k + 1]!, x - k);
}

/** Parameter of a measured segment at arc length `len`, read off its samples. */
function paramAtLength(lengths: Float64Array, len: number): number {
  const steps = lengths.length - 1;
  for (let k = 0; k < steps; k++) {
    const a = lengths[k]!, b = lengths[k + 1]!;
    if (len <= b) return (k + (b > a ? (len - a) / (b - a) : 0)) / steps;
  }
  return 1;
}
