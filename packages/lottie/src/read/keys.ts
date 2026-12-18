/**
 * A Lottie property's value at rest and its keyframes, in ms, each eased in the way the Lottie key
 * before it says: its out and in tangents as a cubic bezier, or a hold as one end step.
 */
import { sampleTrack, type ClipKey, type ClipSampledTrack, type ClipValue, type SampledTrack } from '@weasel-js/animator';
import { deepEqual } from '@weasel-js/registry';
import { msOf, type ReadCtx } from './context';
import type { RawKeyframe, RawProp } from './json';

/** The easing into a key, as a clip key holds it; undefined is straight. */
export type Ease = ClipKey['easing'];

/** One key: when, its value, and the easing into it for each dimension (one entry where they all ease alike). */
export interface Key<T> {
  t: number;
  value: T;
  ease: Ease[];
  /** The control points it arrives and leaves by along a curve (`ti` and `to`), as offsets from its value. */
  handles?: NonNullable<ClipKey['handles']>;
}

/** A property read: its value before its first key, and its keys where it has more than one. */
export interface Prop<T> {
  rest: T;
  keys?: Key<T>[];
  /** Set where a key moves along a curve rather than a straight line. */
  spatial?: boolean;
}

const HOLD: Ease = { steps: 1 };

const pick = (v: number | number[] | undefined, d: number): number | undefined =>
  (Array.isArray(v) ? v[Math.min(d, v.length - 1)] : v);

/** The easing out of `from`, in dimension `d`. */
function easeOf(from: RawKeyframe, d: number): Ease {
  if (from.h === 1) return HOLD;
  const x1 = pick(from.o?.x, d);
  const y1 = pick(from.o?.y, d);
  const x2 = pick(from.i?.x, d);
  const y2 = pick(from.i?.y, d);
  if (x1 === undefined || y1 === undefined || x2 === undefined || y2 === undefined) return undefined;
  // Both handles on the diagonal draw a straight line, whatever their length.
  if (x1 === y1 && x2 === y2) return undefined;
  return { bezier: [x1, y1, x2, y2] };
}

const dimsOf = (k: RawKeyframe): number => Math.max(
  1, ...[k.o?.x, k.o?.y, k.i?.x, k.i?.y].map((v) => (Array.isArray(v) ? v.length : 1)),
);

const sameEase = (a: Ease, b: Ease): boolean => deepEqual(a, b);

/** `eases` as one entry where every dimension eases alike. */
const folded = (eases: Ease[]): Ease[] => (eases.every((e) => sameEase(e, eases[0])) ? [eases[0]] : eases);

const isKeyframes = (k: unknown): k is RawKeyframe[] =>
  Array.isArray(k) && k.length > 0 && typeof k[0] === 'object' && k[0] !== null && 't' in k[0];

/** A tangent as a handle; undefined for none, or one of no length. */
const handleOf = (v: unknown): number[] | undefined =>
  (Array.isArray(v) && v.every((n) => typeof n === 'number') && v.some((n) => Math.abs(n) > 1e-9) ? v as number[] : undefined);

/**
 * `raw` read with `norm` turning each value into a `T`, or `fallback` where it has none. An
 * expression is warned, and the value under it read.
 */
export function readProp<T>(raw: RawProp | undefined, fallback: T, norm: (v: unknown) => T | null, ctx: ReadCtx, what: string): Prop<T> {
  if (!raw || typeof raw !== 'object') return { rest: fallback };
  if (typeof raw.x === 'string') ctx.warn(`${what} is driven by an expression, which is not run; its own value is read`);
  if (!isKeyframes(raw.k)) return { rest: norm(raw.k) ?? fallback };
  const frames = raw.k;
  const keys: Key<T>[] = [];
  let spatial = false;
  let last: T | null = null;
  for (let n = 0; n < frames.length; n++) {
    const f = frames[n];
    const before = frames[n - 1];
    const value: T | null = (f.s !== undefined ? norm(f.s) : null) ?? (before?.e !== undefined ? norm(before.e) : null) ?? last;
    if (value === null || typeof f.t !== 'number') continue;
    const ease = before ? folded(Array.from({ length: dimsOf(before) }, (_, d) => easeOf(before, d))) : [undefined];
    // The key before holds both control points of the span between them.
    const span = before && keys.length > 0 && before.h !== 1 ? { out: handleOf(before.to), in: handleOf(before.ti) } : {};
    if (span.out) keys[keys.length - 1].handles = { ...keys[keys.length - 1].handles, out: span.out };
    keys.push({ t: msOf(f.t, ctx.fr), value, ease, ...(span.in ? { handles: { in: span.in } } : {}) });
    if (span.out || span.in) spatial = true;
    last = value;
  }
  if (keys.length === 0) return { rest: fallback };
  if (keys.length === 1) return { rest: keys[0].value };
  return { rest: keys[0].value, keys, ...(spatial ? { spatial } : {}) };
}

/** A number, or the first of a list of them. */
export const scalarOf = (v: unknown): number | null =>
  (typeof v === 'number' ? v : Array.isArray(v) && typeof v[0] === 'number' ? v[0] : null);

/** A list of numbers, a lone number as a list of one. */
export const vectorOf = (v: unknown): number[] | null =>
  (typeof v === 'number' ? [v] : Array.isArray(v) && v.every((n) => typeof n === 'number') ? v as number[] : null);

/** A number property. */
export const readScalar = (raw: RawProp | undefined, fallback: number, ctx: ReadCtx, what: string): Prop<number> =>
  readProp(raw, fallback, scalarOf, ctx, what);

/** A vector property. */
export const readVector = (raw: RawProp | undefined, fallback: number[], ctx: ReadCtx, what: string): Prop<number[]> =>
  readProp(raw, fallback, vectorOf, ctx, what);

/** Whether some key of `prop` eases its dimensions apart. */
export const easesApart = <T>(prop: Prop<T>): boolean => (prop.keys ?? []).some((k) => k.ease.length > 1);

/** Dimension `d` of a vector property, eased as that dimension is. */
export function axisOf(prop: Prop<number[]>, d: number): Prop<number> {
  return {
    rest: prop.rest[d] ?? 0,
    keys: prop.keys?.map((k) => ({ t: k.t, value: k.value[d] ?? 0, ease: [k.ease[Math.min(d, k.ease.length - 1)]] })),
  };
}

/** `prop` with each value through `map`, and each handle through `bend`; without it the curves between keys go straight. */
export function mapProp<T, U>(prop: Prop<T>, map: (v: T) => U, bend?: (handle: readonly number[]) => number[]): Prop<U> {
  const bent = ({ in: into, out }: NonNullable<Key<T>['handles']>) => ({ ...(into ? { in: bend!(into) } : {}), ...(out ? { out: bend!(out) } : {}) });
  return {
    rest: map(prop.rest),
    keys: prop.keys?.map((k) => ({ t: k.t, value: map(k.value), ease: k.ease, ...(bend && k.handles ? { handles: bent(k.handles) } : {}) })),
    ...(bend && prop.spatial ? { spatial: true } : {}),
  };
}

/**
 * A sampled clip track moving `target` through `prop`'s keys, or null for a property that holds
 * still. Where a key eases its dimensions apart it takes the first's easing, with a warning; a
 * first key after 0 is held from 0, as Lottie holds it. A property that travels a curve goes along
 * it by distance, as lottie-web eases one.
 */
export function trackOf<T extends ClipValue>(target: string, prop: Prop<T>, ctx: ReadCtx, what: string, interpolate?: string): ClipSampledTrack | null {
  if (!prop.keys) return null;
  if (easesApart(prop)) ctx.warn(`${what} eases each of its dimensions its own way; every dimension takes the first's easing`);
  const keys: ClipKey[] = prop.keys.map((k) => ({ t: k.t, value: k.value, ...(k.ease[0] !== undefined ? { easing: k.ease[0] } : {}), ...(k.handles ? { handles: k.handles } : {}) }));
  if (keys[0].t > 0) keys.unshift({ t: 0, value: keys[0].value });
  return { kind: 'sampled', target, keys, ...(prop.spatial ? { pace: 'stop' } : {}), ...(interpolate ? { interpolate } : {}) };
}

/** One time on `keyRowsOf`'s timeline, with each list's key there, null for a list with none. */
export interface KeyRow<K> {
  t: number;
  at: (K | null)[];
}

/**
 * The keys of `lists` on one timeline, in order: each time as often as the list with most keys there
 * holds it, so a jump (two keys at one time) stays two rows, each with the key of every list in its place.
 */
export function keyRowsOf<K extends { t: number }>(lists: readonly (readonly K[])[]): KeyRow<K>[] {
  const times = [...new Set(lists.flatMap((l) => l.map((k) => k.t)))].sort((a, b) => a - b);
  return times.flatMap((t) => {
    const here = lists.map((l) => l.filter((k) => k.t === t));
    const depth = Math.max(...here.map((h) => h.length));
    return Array.from({ length: depth }, (_, j) => ({ t, at: here.map((h) => (h.length ? h[Math.min(j, h.length - 1)] : null)) }));
  });
}

/** `prop`'s value at `t` ms, eased as its keys say. */
export function valueAt(prop: Prop<number[]>, t: number): number[] {
  if (!prop.keys) return prop.rest;
  const track: SampledTrack<number[]> = {
    kind: 'sampled', keys: prop.keys.map((k) => ({ t: k.t, value: k.value, ...(k.ease[0] !== undefined ? { easing: k.ease[0] } : {}) })),
  };
  return sampleTrack(track, t) as number[];
}
