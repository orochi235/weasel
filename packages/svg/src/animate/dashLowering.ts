/**
 * A trim's edges, as fractions of a path's length, lowered to one dash of the span between them on a path of length 1.
 * Through a span of time in which the trim is empty the dash has no length and lies off the path, where neither it nor
 * a repeat of it draws a cap; so the times the edges cross are keyed too, with the dash on one side of each off the path.
 */
import { deepEqual } from '@weasel-js/registry';
import { sampleTrack, type ClipKey, type SampledTrack } from '@weasel-js/animator';
import { cubicAxisExtremaTs, cubicEvalAt, lerp } from '@weasel-js/geom';
import { easingRange, lottieTangentsOf } from './easing';
import { passesAt, piecesInto, SAMPLES } from './keysThrough';

/** The keys of each edge, undefined for one that rests. */
export type EdgeKeys = [start: ClipKey[] | undefined, end: ClipKey[] | undefined];
/** Where a trim's start and end edges sit, as fractions of the path's length. */
export type TrimEdges = readonly [start: number, end: number];
/** An edge at one time: its value just before and just after, and its first key there, if any. */
interface Side { before: number; after: number; keyed: ClipKey | undefined }
/** Both edges at one time. */
interface Moment { t: number; edges: [Side, Side] }

/** The gap after a dash on the path: longer than the whole path, so a second dash never shows. */
const GAP = 1.0001;
/** How far before the path's start the dash of an empty trim lies. */
const OFF = 1;
/** A span this short or shorter is empty: what rounding leaves of two edges that meet. */
const NOTHING = 1e-9;

/** The index of the first of `keys`, in time order, at or after `t`; their length where none is. */
function firstFrom(keys: readonly ClipKey[], t: number): number {
  let [lo, hi] = [0, keys.length];
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (keys[mid].t < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function sideAt(keys: ClipKey[] | undefined, rest: number, t: number): Side {
  if (!keys) return { before: rest, after: rest, keyed: undefined };
  const i = firstFrom(keys, t);
  if (keys[i]?.t === t) {
    let last = i;
    while (keys[last + 1]?.t === t) last++;
    return { before: keys[i].value as number, after: keys[last].value as number, keyed: keys[i] };
  }
  // The two keys around `t` sample as the whole track does there, without a pass over all of it.
  const around = i === 0 ? keys.slice(0, 1) : keys.slice(i - 1, i + 1);
  const v = sampleTrack({ kind: 'sampled', keys: around } as SampledTrack<number>, t) as number;
  return { before: v, after: v, keyed: undefined };
}

/**
 * The times strictly between `from` and `to`, two key times of a trim, where edge `keys` turns or breaks: where its
 * easing is written out at points, and where a bezier's value turns. Between two of them, the edge moves one way.
 */
function turnsOf(keys: readonly ClipKey[] | undefined, from: number, to: number): number[] {
  if (!keys) return [];
  const i = firstFrom(keys, to);
  if (i === 0 || i === keys.length) return [];
  const [t0, t1] = [keys[i - 1].t, keys[i].t];
  const form = lottieTangentsOf(keys[i].easing);
  if ('hold' in form) return [];
  const us = 'expand' in form ? form.expand.map((p) => p.t)
    : cubicAxisExtremaTs(0, form.o.y, form.i.y, 1).map((s) => cubicEvalAt(0, 0, form.o.x, form.o.y, form.i.x, form.i.y, 1, 1, s)[0]);
  return us.map((u) => lerp(t0, t1, u)).filter((t) => t > from && t < to);
}

/**
 * How a quantity of the edges at `which` eases from `prev` into `now`: the one easing every edge
 * that moves there moves by over a whole key segment of its own; else linear, which is exact for
 * linear edges and an approximation for the rest.
 */
function easingInto(prev: Moment, now: Moment, which: (0 | 1)[]): ClipKey['easing'] {
  const moving = which.filter((k) => prev.edges[k].after !== now.edges[k].before);
  const into = moving.map((k) => (prev.edges[k].keyed ? now.edges[k].keyed : undefined));
  if (into.length === 0 || into.some((k) => !k || !deepEqual(k.easing, into[0]!.easing))) return undefined;
  return into[0]!.easing;
}

/** The time before the first of `moments`, between each two, and after the last: whether the trim is empty there. */
function emptySpans(moments: readonly Moment[]): boolean[] {
  const none = ({ edges: [s, e] }: Moment, at: 'before' | 'after'): boolean => e[at] - s[at] <= NOTHING;
  return [
    none(moments[0], 'before'),
    ...moments.slice(1).map((m, i) => none(moments[i], 'after') && none(m, 'before')),
    none(moments[moments.length - 1], 'after'),
  ];
}

/** Keys for one quantity of the dash, `off` where the trim is empty: one per moment, two where it jumps. */
function keysOf(moments: Moment[], which: (0 | 1)[], off: ClipKey['value'], value: (start: number, end: number) => ClipKey['value']): ClipKey[] {
  const empty = emptySpans(moments);
  return moments.flatMap(({ t, edges: [s, e] }, i): ClipKey[] => {
    const before = empty[i] ? off : value(s.before, e.before);
    const after = empty[i + 1] ? off : value(s.after, e.after);
    const easing = i > 0 && !empty[i] ? easingInto(moments[i - 1], moments[i], which) : undefined;
    const keys: ClipKey[] = [easing === undefined ? { t, value: before } : { t, value: before, easing }];
    if (!deepEqual(after, before)) keys.push({ t, value: after });
    return keys;
  });
}

/** Every value edge `keys` reaches, eased past its keys included; `rest` where it has none. */
function reachOf(keys: readonly ClipKey[] | undefined, rest: number): number[] {
  if (!keys) return [rest];
  return keys.flatMap((k, n) => {
    if (n === 0) return [k.value as number];
    const [a, b] = [keys[n - 1].value as number, k.value as number];
    return [...easingRange(k.easing).map((v) => lerp(a, b, v)), b];
  });
}

/** The gap after the dash: the farther either edge goes off the path, the longer, as the dash's repeats move with it. */
function gapOf(edges: EdgeKeys, rest: TrimEdges, moments: Moment[]): number {
  let off = emptySpans(moments).includes(true) ? OFF : 0;
  for (const v of reachOf(edges[0], rest[0])) off = Math.max(off, v - 1);
  for (const v of reachOf(edges[1], rest[1])) off = Math.max(off, -v);
  return GAP + off;
}

const isLinear = (easing: ClipKey['easing']): boolean => easing === undefined || easing === 'linear';

/** How the edges move from one time either has a key at to the next. */
interface Span {
  from: number;
  to: number;
  /** Whether every edge that moves there moves linearly. */
  straight: boolean;
  /** Whether the dash moves exactly as the edges do: they move linearly, or every one that moves does over a whole key
   *  segment of its own by one easing, which the dash's length and offset then move by too. */
  exact: boolean;
  /** How long the trim is `u` of the way through. */
  length: (u: number) => number;
  /** Where in 0..1 of the span either edge turns or breaks, with 0 and 1: between two, every edge moves one way. */
  bounds: number[];
}

function spanOf(edges: EdgeKeys, rest: TrimEdges, from: number, to: number): Span {
  const into: { keyed: boolean; easing: ClipKey['easing'] }[] = [];
  edges.forEach((keys, k) => {
    if (!keys || sideAt(keys, rest[k], from).after === sideAt(keys, rest[k], to).before) return;
    const end = keys[firstFrom(keys, to)];
    if (end) into.push({ keyed: keys[firstFrom(keys, from)]?.t === from && end.t === to, easing: end.easing });
  });
  const straight = into.every((e) => isLinear(e.easing));
  const length = (u: number): number => {
    const at = u >= 1 ? 'before' : 'after';
    const [start, end] = [0, 1].map((k) => sideAt(edges[k], rest[k], u >= 1 ? to : lerp(from, to, u))[at]);
    return end - start;
  };
  const turns = [...turnsOf(edges[0], from, to), ...turnsOf(edges[1], from, to)].map((t) => (t - from) / (to - from));
  const bounds = [...new Set([0, ...turns, 1])].sort((a, b) => a - b);
  return { from, to, straight, exact: straight || into.every((e) => e.keyed && deepEqual(e.easing, into[0].easing)), length, bounds };
}

/** Every time either edge has a key, in order. */
const keyTimes = (edges: EdgeKeys): number[] => [...new Set(edges.flatMap((keys) => keys?.map((k) => k.t) ?? []))].sort((a, b) => a - b);

/** Where in 0..1 of `span` to look at the trim: its bounds, and samples where its edges do not move straight. */
function probesOf({ straight, bounds }: Span): number[] {
  if (straight) return bounds;
  return [...new Set([...bounds, ...Array.from({ length: SAMPLES - 1 }, (_, k) => (k + 1) / SAMPLES)])].sort((a, b) => a - b);
}

/**
 * Whether what the trim shows at the ends of `span`, nothing or something, is not what it shows all the way through:
 * the dash shows nothing through a span only where it shows nothing at both ends. Read at the span's bounds, between
 * two of which each edge moves one way, so no breakpoint or turn of an easing goes unseen.
 */
function changes(span: Span): boolean {
  const [first, last] = [span.length(0), span.length(1)];
  const inner = probesOf(span).filter((u) => u > 0 && u < 1).map(span.length);
  if (first <= NOTHING && last <= NOTHING) return inner.some((v) => v > NOTHING);
  // Shown at one end and past empty at the other, the edges cross inside.
  return inner.some((v) => v <= NOTHING) || Math.min(first, last) < -NOTHING;
}

/** `edges` with each key's easing that jumps or bends written out as keys where the dash cannot carry it: a span the
 *  edges move through by different easings, or one through part of which the trim is empty. */
function writtenOut(edges: EdgeKeys, rest: TrimEdges): EdgeKeys {
  const times = keyTimes(edges);
  // In time order, so each edge's keys find the spans they overlap by walking forward.
  const spans = times.slice(1).map((to, i) => spanOf(edges, rest, times[i], to)).filter((span) => !span.exact || changes(span));
  return edges.map((keys) => {
    if (!keys) return keys;
    let next = 0;
    return keys.flatMap((to, n): ClipKey[] => {
      if (n === 0) return [to];
      const from = keys[n - 1];
      while (next < spans.length && spans[next].to <= from.t) next++;
      if (!(next < spans.length && spans[next].from < to.t)) return [to];
      if ('hold' in lottieTangentsOf(to.easing)) return [{ t: to.t, value: from.value }, { t: to.t, value: to.value }];
      return piecesInto(from, to, (v) => lerp(from.value as number, to.value as number, v));
    });
  }) as EdgeKeys;
}

/** The times the dash is keyed at: every key time of either edge, where the edges cross, and samples through each span
 *  their easings cannot carry exactly. */
function timesOf(edges: EdgeKeys, rest: TrimEdges): number[] {
  const times = keyTimes(edges);
  return times.flatMap((t, i) => {
    if (i + 1 === times.length) return [t];
    const span = spanOf(edges, rest, t, times[i + 1]);
    if (span.exact && !changes(span)) return [t];
    const probes = probesOf(span);
    return [...probes.slice(0, -1), ...passesAt(span.length, [0], probes)].sort((a, b) => a - b).map((u) => lerp(t, span.to, u));
  });
}

/** The keys of the dash array and the dash offset that draw a trim whose edges move by `given`, one with no keys resting at `rest`. */
export function dashKeysOf(given: EdgeKeys, rest: TrimEdges): { dash: ClipKey[]; offset: ClipKey[] } {
  const edges = writtenOut(given, rest);
  const moments = timesOf(edges, rest).map((t): Moment => ({ t, edges: [sideAt(edges[0], rest[0], t), sideAt(edges[1], rest[1], t)] }));
  const gap = gapOf(edges, rest, moments);
  return {
    dash: keysOf(moments, [0, 1], [0, gap], (s, e) => [Math.max(0, e - s), gap]),
    offset: keysOf(moments, [0], OFF, (s) => -s),
  };
}
