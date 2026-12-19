import { keys as keysPatch, type KeyHandles, type Patch, type Setting } from '@msb235/blits';
import { axesOf } from '../engine/axes';
import { lerpAxes } from '../engine/offsetMath';
import { resolveKeyEasing, type KeyEasing } from './keyEasing';
import { targetStops } from './targetStops';
import type { Keyframe, SampledTrack } from './types';

/** `v` the track's value; with `face`, `p` its point and `a` the angle blits faces it at. */
type Out = { v: unknown; p?: number[]; a?: number };
/** What an interpolated track's stops carry: blits finds the segment and eases it, and the
 *  track's own function makes the value. */
interface Box { i: number; value: unknown }

interface Built {
  /** What it was built from, so a cache handed another track, or new keys, rebuilds. */
  track: object;
  keys: readonly unknown[];
  /** Null where there is nothing to interpolate: one key time, or values with no way to lerp. */
  patch: Patch<number, Out, void> | null;
  t0: number;
  span: number;
  /** Every key's time to the value sampling exactly there returns: the later of keys sharing a
   *  time, and the key's own value where blits would reach it as `a + (b - a) * ease(1)`. */
  exact: Map<number, unknown>;
  /** For a track that makes its own values, each interior key's time to a fresh value there, so
   *  a caller changing its sample leaves the key alone; for a track on a target or lerped field by
   *  field, every key's. */
  fresh: Map<number, () => unknown> | null;
  /** What it holds before its first key and after its last: fresh each call where `fresh` covers every key. */
  first: () => unknown;
  last: () => unknown;
  read: (v: unknown) => unknown;
  /** With `face`, the angle the track heads at, at time `t`; undefined from a blits with no keys `face`. */
  turn?: (t: number) => number | undefined;
}

/** Whether `easing` holds the value before its key until it, covering no ground on the way. */
const jumps = (easing: KeyEasing | undefined): boolean =>
  typeof easing === 'object' && 'steps' in easing && easing.steps === 1 && (easing.jump ?? 'end') === 'end';

/** The path a face follows through `points`, the track's own x and y: one that stays put where a key jumps, and is run
 *  mirrored where a key is reached going `back`, so it heads the way the path does. A handle on either side of a key
 *  is turned as its segment is. */
function facedPath(keys: readonly Keyframe<unknown>[], points: readonly (readonly number[])[]): { p: number[]; handles?: KeyHandles }[] {
  const sign = (i: number): number => (keys[i]?.back ? -1 : 1);
  const turned = (h: readonly number[], by: number): number[] => [h[0] * by, h[1] * by];
  let p = points[0].slice(0, 2);
  return keys.map((k, i) => {
    if (i > 0 && !jumps(k.easing)) p = [0, 1].map((c) => p[c] + sign(i) * (points[i][c] - points[i - 1][c]));
    const { in: into, out } = k.handles ?? {};
    return { p, ...(k.handles ? { handles: { ...(into ? { in: turned(into, sign(i)) } : {}), ...(out ? { out: turned(out, sign(i + 1)) } : {}) } } : {}) };
  });
}

const NO_SETTING = {} as Setting<void>;
/** Where a cache holds its track's `Built`; segment indexes start at 1. A `WeakMap` keyed on the
 *  cache instead cost about a fifth of every sample. */
const BUILT = -1;

function build<T>(track: SampledTrack<T>, cache: Map<number, (u: number) => T> | undefined): Built {
  const { keys } = track;
  let t0 = Infinity;
  let t1 = -Infinity;
  const exact = new Map<number, unknown>();
  for (const k of keys) {
    t0 = Math.min(t0, k.t);
    t1 = Math.max(t1, k.t);
    exact.set(k.t, k.value);
  }
  const span = t1 - t0;
  const head = keys[0].value;
  const tail = keys[keys.length - 1].value;
  const out: Built = { track, keys, patch: null, t0, span, exact, fresh: null, first: () => head, last: () => tail, read: (v) => v };
  const { interpolator, interpolate } = track;
  const onTarget = track.target && !interpolator && !interpolate ? targetStops(track) : null;
  const fields = !onTarget && !interpolator && !interpolate ? axesOf(head) : null;
  if (onTarget) {
    // A key answers as a sample between keys does: built from its axes, turns carried over.
    const { axes, stops } = onTarget;
    out.fresh = new Map(keys.map((k, i) => [k.t, () => axes.from(stops[i])]));
    out.first = () => axes.from(stops[0]);
    out.last = () => axes.from(stops[stops.length - 1]);
  } else if (fields && fields.shape !== 'number') {
    const copy = (v: unknown): unknown => fields.from(fields.to(v as T));
    out.fresh = new Map(keys.map((k) => [k.t, () => copy(k.value)]));
    out.first = () => copy(head);
    out.last = () => copy(tail);
  }
  if (span <= 0) return out;

  const ease = (k: (typeof keys)[number]) => (k.easing ? resolveKeyEasing(k.easing) : undefined);
  const { face } = track;
  if (face && (interpolator || interpolate)) throw new Error('sampleTrack: a track with face is sampled in axes, with no interpolate or interpolator');
  /** The patch's stops for keys at `values`, in axes: each with its value and, with a face, its point on the path that follows. */
  const stopsFor = (values: readonly unknown[], curved = true) => {
    const faced = face ? facedPath(keys, values as number[][]) : null;
    return keys.map((k, i) => ({
      at: (k.t - t0) / span,
      delta: { v: values[i], ...(faced ? { p: faced[i].p } : {}) },
      ease: ease(k),
      ...(curved && k.handles ? { handles: { v: k.handles, ...(faced ? { p: faced[i].handles } : {}) } } : {}),
    }));
  };
  const facing = face ? { face: { channel: 'a', along: 'p', offset: face.offset ?? 0 } as const } : {};
  const pace = { ...(track.pace === undefined ? {} : { pace: track.pace }), ...facing };
  const turnBy = (patch: Patch<number, Out, void>) => (t: number): number | undefined => patch.at((t - t0) / span, 0, NO_SETTING).a;
  if (onTarget) {
    const { axes, stops } = onTarget;
    // A rotation turns along the arc between keys; blits' own lerp would cut across the sphere.
    const arc = ((x: number[], y: number[], u: number) => lerpAxes(axes, x, y, u)) as (a: never, b: never, u: number) => unknown;
    out.patch = axes.rotations?.length
      // The arc reads neither handles nor pace, so a face is given neither: it heads the way the value goes.
      ? keysPatch<number, Out>(1, stopsFor(stops, false), { lerpBy: (channel) => (channel === 'v' ? arc : undefined), ...facing })
      : keysPatch<number, Out>(1, stopsFor(stops), pace);
    out.read = (v) => axes.from(v as number[]);
    if (face) out.turn = turnBy(out.patch);
    return out;
  }
  if (interpolator || interpolate) {
    const boxes: Box[] = keys.map((k, i) => ({ i, value: k.value }));
    const lerp = (a: Box, b: Box, u: number): Box => {
      if (interpolator) {
        let fn = cache?.get(b.i);
        if (!fn) {
          fn = interpolator(a.value as T, b.value as T);
          cache?.set(b.i, fn);
        }
        return { i: -1, value: fn(u) };
      }
      return { i: -1, value: interpolate!(a.value as T, b.value as T, u) };
    };
    out.patch = keysPatch<number, Out>(
      1,
      keys.map((k, i) => ({ at: (k.t - t0) / span, delta: { v: boxes[i] }, ease: ease(k) })),
      { lerpBy: () => lerp as (a: never, b: never, u: number) => unknown },
    );
    out.read = (v) => (v as Box).value;
    out.fresh = new Map();
    for (let i = 0; i < keys.length - 1; i++) {
      const at = keys[i].t;
      if (at > t0 && at < t1) out.fresh.set(at, () => lerp(boxes[i], boxes[i + 1], 0).value);
    }
    return out;
  }

  const axes = fields;
  if (!axes) return out;
  for (const k of keys) {
    if (axesOf(k.value)?.shape !== axes.shape) {
      throw new Error(`sampleTrack: every key needs the shape of the first (${axes.shape})`);
    }
  }
  const scalar = axes.shape === 'number';
  out.patch = keysPatch<number, Out>(
    1,
    stopsFor(keys.map((k) => (scalar ? k.value : axes.to(k.value)))),
    pace,
  );
  if (!scalar) out.read = (v) => axes.from(v as number[]);
  if (face) out.turn = turnBy(out.patch);
  return out;
}

/**
 * Sample a track at `t`. Pure: no state, no side effects, safe to call for any
 * `t` in any order — which is what makes scrubbing free.
 *
 * `segmentCache` holds what sampling builds from the keys: the track's blits
 * patch and its `interpolator` factories. Handed another track or a replaced
 * `keys` array, it rebuilds; a key edited in place needs the cache dropped,
 * which `createTimeline` does on `edit`. With no cache, every call builds afresh.
 */
export function sampleTrack<T>(
  track: SampledTrack<T>,
  t: number,
  segmentCache?: Map<number, (u: number) => T>,
): T | undefined {
  if (track.keys.length === 0) return undefined;
  const cache = segmentCache as Map<number, unknown> | undefined;
  let b = cache?.get(BUILT) as Built | undefined;
  if (!b || b.track !== track || b.keys !== track.keys) {
    cache?.clear();
    b = build(track, segmentCache);
    cache?.set(BUILT, b);
  }
  const value = sampleBuilt(b, t);
  return (b.turn && !Number.isNaN(t) ? withAngle(value, b.turn(t)) : value) as T;
}

/** `value` with its third number `angle`, as a face writes it; a value with no third number, a let-go one, as it is. */
function withAngle(value: unknown, angle: number | undefined): unknown {
  if (angle === undefined || !Array.isArray(value) || value.length < 3) return value;
  const out = [...(value as number[])];
  out[2] = angle;
  return out;
}

/** What `b`'s track holds at `t`, before a face writes its angle. */
function sampleBuilt(b: Built, t: number): unknown {
  if (Number.isNaN(t)) return b.first();
  const fresh = b.fresh?.get(t);
  if (fresh) return fresh();
  const hit = b.exact.get(t);
  if (hit !== undefined || b.exact.has(t)) return hit;
  if (!b.patch) {
    if (t < b.t0) return b.first();
    if (t >= b.t0 + b.span) return b.last();
    throw new Error('sampleTrack: interpolate or interpolator is required for non-numeric keyframe values');
  }
  return b.read(b.patch.at((t - b.t0) / b.span, 0, NO_SETTING).v);
}
