/**
 * Several properties that move on keys of their own, put on one timeline of keys: a span stays two
 * keys where the easing between them says exactly what every property does, and is keyed at each
 * whole source frame where none does. A jump stays a jump.
 */
import { sampleTrack, type ClipKey, type SampledTrack } from '@weasel-js/animator';
import { deepEqual } from '@weasel-js/registry';
import { msOf } from './context';
import { HOLD, type Ease, type Key, type Prop } from './keys';

/** One property among those flattened together. */
export interface Lane<V> {
  readonly rest: V;
  readonly keys: readonly Key<V>[];
  /** Its value at `t` ms, eased as its keys say; at a jump, the value after it. */
  at(t: number): V;
}

/** Every lane's value at one time, and the easing into it for all of them. */
export interface Row<V> {
  t: number;
  values: V[];
  ease: Ease;
}

const clipKeysOf = <V>(keys: readonly Key<V>[], ease: (k: Key<V>) => Ease, value: (v: V) => unknown = (v) => v) =>
  keys.map((k) => ({ t: k.t, value: value(k.value), ...(ease(k) !== undefined ? { easing: ease(k) } : {}) })) as (ClipKey & { value: never })[];

/** `prop` as a lane, its values blended by `interpolate`, or as numbers are without one. */
export function laneOf<V>(prop: Prop<V>, interpolate?: (a: V, b: V, u: number) => V): Lane<V> {
  const { rest, keys = [] } = prop;
  if (keys.length === 0) return { rest, keys, at: () => rest };
  const track = { kind: 'sampled', keys: clipKeysOf(keys, (k) => k.ease[0]), ...(interpolate ? { interpolate } : {}) } as SampledTrack<V>;
  const cache = new Map<number, (u: number) => V>();
  return { rest, keys, at: (t) => sampleTrack(track, t, cache) as V };
}

/** The easing at dimension `d` of a key that may ease every dimension alike. */
const easeAt = (ease: readonly Ease[], d: number): Ease => ease[Math.min(d, ease.length - 1)];

/** A vector property as a lane, each dimension eased its own way. */
export function vectorLaneOf(prop: Prop<number[]>): Lane<number[]> {
  const { rest, keys = [] } = prop;
  if (keys.every((k) => k.ease.length <= 1)) return laneOf(prop);
  const axes = rest.map((r, d) => laneOf({ rest: r, keys: keys.map((k) => ({ t: k.t, value: k.value[d] ?? 0, ease: [easeAt(k.ease, d)] })) }));
  // A dimension that holds still through a span has no say in how the span eases.
  const shown = keys.map((k, n): Key<number[]> => {
    const eases = k.value.flatMap((v, d) => (n > 0 && v !== keys[n - 1].value[d] ? [easeAt(k.ease, d)] : []));
    return { ...k, ease: eases.every((e) => deepEqual(e, eases[0])) ? [eases[0]] : eases };
  });
  return { rest, keys: shown, at: (t) => axes.map((a) => a.at(t)) };
}

const holds = (k: Key<unknown>): boolean => k.ease[0] === HOLD;

/** `lane`'s value as `t` is reached, before any jump there. */
function arriving<V>({ rest, keys, at }: Lane<V>, t: number): V {
  const n = keys.findIndex((k) => k.t >= t);
  if (n === 0 || keys.length === 0) return rest;
  const key = keys[n] as Key<V> | undefined;
  if (key === undefined || holds(key)) return keys[(n < 0 ? keys.length : n) - 1].value;
  return key.t === t ? key.value : at(t);
}

/** `lane`'s value from `t` on, after any jump there. */
const leaving = <V>(lane: Lane<V>, t: number): V => lane.keys.filter((k) => k.t === t).pop()?.value ?? lane.at(t);

/** The easing of `lane` through the span `a` to `b`, which none of its keys is inside: null where it holds still, and
 *  'part' where the span is only a part of an eased one, or its dimensions ease apart. */
function easeThrough<V>({ keys }: Lane<V>, a: number, b: number): { ease: Ease } | 'part' | null {
  const n = keys.findIndex((k) => k.t > a);
  const [from, to] = [keys[n - 1], keys[n]] as (Key<V> | undefined)[];
  if (!from || !to || holds(to) || deepEqual(from.value, to.value)) return null;
  if (to.ease.length > 1) return 'part';
  const ease = to.ease[0];
  return ease === undefined || (from.t === a && to.t === b) ? { ease } : 'part';
}

/** The one easing every lane that moves through `a` to `b` takes, null where none moves; undefined where no one easing does. */
function sharedEase<V>(lanes: readonly Lane<V>[], a: number, b: number): { ease: Ease } | null | undefined {
  const moving = lanes.map((l) => easeThrough(l, a, b)).filter((e) => e !== null);
  const [first = null] = moving;
  return first === 'part' || moving.some((e) => !deepEqual(e, first)) ? undefined : first;
}

/** The whole frames between `a` and `b` ms, neither included, in ms. */
function framesBetween(a: number, b: number, fr: number): number[] {
  const near = 1e-6;
  const [from, to] = [Math.floor((a / 1000) * fr + near) + 1, Math.ceil((b / 1000) * fr - near)];
  return Array.from({ length: Math.max(0, to - from) }, (_, k) => msOf(from + k, fr));
}

/**
 * `lanes` on one timeline. `exact` says whether what the caller builds from the values follows a span
 * where every moving lane takes the one easing `ease` from `from` to `to`, blended by that easing alone.
 * `sampled` is set where some span is keyed frame by frame, straight between.
 */
export function flattened<V>(
  lanes: readonly Lane<V>[], fr: number, exact: (from: V[], to: V[], ease: Ease) => boolean,
): { rows: Row<V>[]; sampled: boolean } {
  const times = [...new Set(lanes.flatMap((l) => l.keys.map((k) => k.t)))].sort((a, b) => a - b);
  const rows: Row<V>[] = [];
  let sampled = false;
  times.forEach((t, n) => {
    const into = lanes.map((l) => arriving(l, t));
    const out = lanes.map((l) => leaving(l, t));
    const jumps = !deepEqual(into, out);
    const shared = n === 0 ? null : sharedEase(lanes, times[n - 1], t);
    if (shared && exact(rows[rows.length - 1].values, into, shared.ease)) rows.push({ t, values: into, ease: shared.ease });
    else if (shared !== null) {
      sampled = true;
      for (const f of framesBetween(times[n - 1], t, fr)) rows.push({ t: f, values: lanes.map((l) => l.at(f)), ease: undefined });
      rows.push({ t, values: into, ease: undefined });
    } else if (n === 0 || !jumps) rows.push({ t, values: into, ease: undefined });
    if (jumps) rows.push({ t, values: out, ease: HOLD });
  });
  return { rows, sampled };
}
