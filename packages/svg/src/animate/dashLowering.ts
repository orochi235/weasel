/**
 * A trim's edges, as fractions of a path's length, lowered to one dash of the span between them on a path of length 1.
 * Through a span of time in which the trim is empty the dash has no length and lies off the path, where neither it nor
 * a repeat of it draws a cap; so the times the edges cross are keyed too, with the dash on one side of each off the path.
 */
import { deepEqual } from '@weasel-js/registry';
import { sampleTrack, type ClipKey, type SampledTrack } from '@weasel-js/animator';
import { lerp } from '@weasel-js/geom';
import { lottieTangentsOf } from './easing';
import { passesOf, piecesInto, SAMPLES } from './keysThrough';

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

function sideAt(keys: ClipKey[] | undefined, rest: number, t: number): Side {
  if (!keys) return { before: rest, after: rest, keyed: undefined };
  const here = keys.filter((k) => k.t === t);
  if (here.length > 0) return { before: here[0].value as number, after: here[here.length - 1].value as number, keyed: here[0] };
  const v = sampleTrack({ kind: 'sampled', keys } as SampledTrack<number>, t) as number;
  return { before: v, after: v, keyed: undefined };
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

/** The gap after the dash: the farther it goes off the path, the longer, as the dash's repeats move with it. */
function gapOf(moments: Moment[]): number {
  const off = moments.flatMap(({ edges: [s, e] }) => [s.before - 1, s.after - 1, -e.before, -e.after]);
  return GAP + Math.max(emptySpans(moments).includes(true) ? OFF : 0, ...off);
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
}

function spanOf(edges: EdgeKeys, rest: TrimEdges, from: number, to: number): Span {
  const into: { keyed: boolean; easing: ClipKey['easing'] }[] = [];
  edges.forEach((keys, k) => {
    if (!keys || sideAt(keys, rest[k], from).after === sideAt(keys, rest[k], to).before) return;
    const end = keys.find((key) => key.t >= to);
    if (end) into.push({ keyed: keys.some((key) => key.t === from) && end.t === to, easing: end.easing });
  });
  const straight = into.every((e) => isLinear(e.easing));
  const length = (u: number): number => {
    const at = u >= 1 ? 'before' : 'after';
    const [start, end] = [0, 1].map((k) => sideAt(edges[k], rest[k], u >= 1 ? to : lerp(from, to, u))[at]);
    return end - start;
  };
  return { from, to, straight, exact: straight || into.every((e) => e.keyed && deepEqual(e.easing, into[0].easing)), length };
}

/** Every time either edge has a key, in order. */
const keyTimes = (edges: EdgeKeys): number[] => [...new Set(edges.flatMap((keys) => keys?.map((k) => k.t) ?? []))].sort((a, b) => a - b);

/** Whether what the trim shows at the ends of `span`, nothing or something, is not what it shows all the way through. */
function changes({ length, straight }: Span): boolean {
  const [first, last] = [length(0), length(1)];
  if (straight) return Math.max(first, last) > NOTHING && Math.min(first, last) < -NOTHING;
  const shown = Math.max(first, last) > NOTHING;
  return Array.from({ length: SAMPLES - 1 }, (_, k) => length((k + 1) / SAMPLES) > NOTHING).some((v) => v !== shown);
}

/** `edges` with each key's easing that jumps or bends written out as keys where the dash cannot carry it: a span the
 *  edges move through by different easings, or one through part of which the trim is empty. */
function writtenOut(edges: EdgeKeys, rest: TrimEdges): EdgeKeys {
  const times = keyTimes(edges);
  const spans = times.slice(1).map((to, i) => spanOf(edges, rest, times[i], to)).filter((span) => !span.exact || changes(span));
  const out = (from: ClipKey, to: ClipKey): ClipKey[] => {
    if (!spans.some((span) => span.from < to.t && span.to > from.t)) return [to];
    if ('hold' in lottieTangentsOf(to.easing)) return [{ t: to.t, value: from.value }, { t: to.t, value: to.value }];
    return piecesInto(from, to, (v) => lerp(from.value as number, to.value as number, v));
  };
  return edges.map((keys) => keys?.flatMap((k, n) => (n === 0 ? [k] : out(keys[n - 1], k)))) as EdgeKeys;
}

/** The times the dash is keyed at: every key time of either edge, where the edges cross, and samples through each span
 *  their easings cannot carry exactly. */
function timesOf(edges: EdgeKeys, rest: TrimEdges): number[] {
  const times = keyTimes(edges);
  return times.flatMap((t, i) => {
    if (i + 1 === times.length) return [t];
    const span = spanOf(edges, rest, t, times[i + 1]);
    if (span.exact && !changes(span)) return [t];
    const count = span.straight ? 1 : SAMPLES;
    const steps = Array.from({ length: count }, (_, k) => k / count);
    return [...steps, ...passesOf(span.length, [0], count)].sort((a, b) => a - b).map((u) => lerp(t, span.to, u));
  });
}

/** The keys of the dash array and the dash offset that draw a trim whose edges move by `given`, one with no keys resting at `rest`. */
export function dashKeysOf(given: EdgeKeys, rest: TrimEdges): { dash: ClipKey[]; offset: ClipKey[] } {
  const edges = writtenOut(given, rest);
  const moments = timesOf(edges, rest).map((t): Moment => ({ t, edges: [sideAt(edges[0], rest[0], t), sideAt(edges[1], rest[1], t)] }));
  const gap = gapOf(moments);
  return {
    dash: keysOf(moments, [0, 1], [0, gap], (s, e) => [Math.max(0, e - s), gap]),
    offset: keysOf(moments, [0], OFF, (s) => -s),
  };
}
