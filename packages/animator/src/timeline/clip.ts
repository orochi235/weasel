import type { KeyHandles, Remap } from '@msb235/blits';
import { getOwn, isFiniteNumber } from '@weasel-js/registry';
import {
  EASINGS, reviveTypedArrays, tagTypedArray, tagTypedArrays, type BezierEasing, type EasingName,
} from '@weasel-js/geom';
import { axisIndexes } from '../axisNames';
import { checkClip } from './clipShape';
import type {
  BoundClip, Clip, ClipBinder, ClipEventTrack, ClipKey, ClipRemap, ClipSampledTrack, ClipTimeline, ClipTimelineTrack, ClipTrack,
  ClipValue,
} from './clipTypes';
import { isBlitsEasing, resolveKeyEasing, type BlitsEasing, type KeyEasing } from './keyEasing';
import type { Target } from '../target';
import type { EventTrack, Keyframe, NestedTimeline, SampledTrack, TimelineEvent, TimelineTrack, Track, TrackFace } from './types';

export type {
  BoundClip, Clip, ClipBinder, ClipEventTrack, ClipKey, ClipRemap, ClipSampledTrack, ClipTimeline, ClipTimelineTrack, ClipTrack,
  ClipValue,
} from './clipTypes';

const defined = <T extends object>(o: T): T => {
  for (const k in o) if (o[k] === undefined) delete o[k];
  return o;
};

/** A remap's own copy, its window and curve points not shared with the one it was read from. */
const remapCopy = (r: Remap): ClipRemap => defined<ClipRemap>({
  window: r.window && [r.window[0], r.window[1]],
  curve: r.curve === undefined ? undefined : (JSON.parse(JSON.stringify(r.curve)) as ClipRemap['curve']),
  length: r.length,
});

/** Named ranges' own copy. */
const rangesCopy = (ranges: Clip['ranges']): Clip['ranges'] =>
  ranges && Object.fromEntries(Object.entries(ranges).map(([name, [a, b]]) => [name, [a, b]]));

function bindTrack(track: ClipTrack, binder: ClipBinder): Track {
  if (track.kind === 'timeline') {
    const shown = track.shown === undefined ? undefined : binder.target?.(track.shown);
    if (track.shown !== undefined && !shown) throw new Error(`bindClip: the binder has no target named "${track.shown}".`);
    return defined<TimelineTrack>({
      kind: 'timeline', label: track.label, at: track.at, timeline: bindTimeline(track.timeline, binder),
      window: track.window && [track.window[0], track.window[1] ?? Infinity], restores: track.restores, shown, shownName: track.shown,
      rate: track.rate, loop: track.loop, remap: track.remap && remapCopy(track.remap),
    });
  }
  if (track.kind === 'event') {
    return defined<EventTrack>({
      kind: 'event',
      label: track.label,
      events: track.events.map((e) => {
        const does = binder.event?.(e.name, e.data);
        if (!does) throw new Error(`bindClip: the binder has no event named "${e.name}".`);
        return defined<TimelineEvent>({ t: e.t, name: e.name, data: e.data, fire: does.fire, book: does.book });
      }),
    });
  }
  const target = track.target === undefined ? undefined : binder.target?.(track.target);
  if (track.target !== undefined && !target) throw new Error(`bindClip: the binder has no target named "${track.target}".`);
  const interpolate = track.interpolate === undefined ? undefined : binder.interpolate && getOwn(binder.interpolate, track.interpolate);
  if (track.interpolate !== undefined && !interpolate) {
    throw new Error(`bindClip: the binder has no interpolation named "${track.interpolate}".`);
  }
  return defined<SampledTrack<ClipValue>>({
    kind: 'sampled',
    label: track.label,
    keys: boundKeys(track.keys),
    target,
    targetName: track.target,
    interpolate,
    interpolateName: track.interpolate,
    ...bindWeight(track, binder),
    axes: bindAxes(track, target),
    composite: track.composite,
    pace: track.pace,
    face: track.face && { ...track.face },
  });
}

/** `keys`' own copy, each typed array in a value made an array again. */
const boundKeys = (keys: readonly ClipKey[]) => keys.map((k) => ({ ...k, value: reviveTypedArrays(k.value) as ClipValue }));

function bindWeight(track: ClipSampledTrack, binder: ClipBinder): Pick<SampledTrack<ClipValue>, 'weight' | 'weightName'> {
  const { weight } = track;
  if (Array.isArray(weight)) return { weight: boundKeys(weight) as Keyframe<number>[] };
  if (typeof weight !== 'string') return { weight };
  const read = binder.weight?.(weight);
  if (!read) throw new Error(`bindClip: the binder has no weight named "${weight}".`);
  return { weight: read, weightName: weight };
}

/** A clip track's axes for the live track, refused here where its target has no such axes
 *  rather than when the playhead first reaches the track. */
function bindAxes(track: ClipSampledTrack, target: Target<unknown> | undefined): SampledTrack<ClipValue>['axes'] {
  const { axes } = track;
  if (!axes) return undefined;
  const where = `bindClip: track "${track.label ?? ''}"`;
  if (!target) throw new Error(`${where} names axes and no target.`);
  axisIndexes(target.axes, axes, `${where} on the target "${track.target}"`);
  return [...axes] as SampledTrack<ClipValue>['axes'];
}

function bindTimeline(timeline: ClipTimeline, binder: ClipBinder): NestedTimeline {
  return defined<NestedTimeline>({
    tracks: timeline.tracks.map((t) => bindTrack(t, binder)),
    duration: timeline.duration === null ? Infinity : timeline.duration,
  });
}

/**
 * The live timeline a clip describes, for `animator.timeline`: each sampled track given the
 * target and interpolation it names, each event what the binder says it does. The tracks
 * keep those names, so `toClip` can write them back after an editor has changed them.
 * Throws on a name the binder does not resolve, and on a clip with a field of the wrong type, naming it.
 */
export function bindClip(clip: Clip, binder: ClipBinder): BoundClip {
  checkClip(clip);
  return defined<BoundClip>({ ...bindTimeline(clip, binder), loop: clip.loop, ranges: rangesCopy(clip.ranges) });
}

const EASING_NAMES = new Map<unknown, EasingName>(
  (Object.keys(EASINGS) as EasingName[]).map((name) => [EASINGS[name], name]),
);

/** Whether `v` round-trips through JSON, read before `tagTypedArrays`, which writes a `Map` as `{}`. With
 *  `typedArrays`, a typed array of finite numbers passes, as `tagTypedArrays` tags it. */
function isClipValue(v: unknown, typedArrays: boolean, open = new Set<object>()): boolean {
  if (v === null || typeof v === 'string' || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  // A value inside itself has no JSON form; one reached twice by different paths does.
  if (typeof v === 'object' && open.has(v)) return false;
  const members = (list: readonly unknown[]): boolean => {
    open.add(v as object);
    const ok = list.every((m) => isClipValue(m, typedArrays, open));
    open.delete(v as object);
    return ok;
  };
  if (Array.isArray(v)) return members(v);
  const tagged = typedArrays ? tagTypedArray(v) : undefined;
  if (tagged) return tagged.data.every((d) => d === '-0' || isFiniteNumber(d));
  if (typeof v !== 'object' || Object.prototype.toString.call(v) !== '[object Object]') return false;
  return members(Object.values(v as object).filter((member) => member !== undefined));
}

/** `n`, refused where it is not finite: JSON writes that as `null`, which `bindClip` refuses. */
function finiteOrThrow(n: number, problem: string): number {
  if (!Number.isFinite(n)) throw new Error(`toClip: ${problem.replace('#', String(n))}, which JSON cannot hold.`);
  return n;
}

/** `n`, written `null` where it is `Infinity`, as JSON writes it and `bindClip` reads it back; refused where otherwise not finite. */
const endlessOr = (n: number, problem: string): number | null => (n === Infinity ? null : finiteOrThrow(n, problem));

/** The first number in `value`, at any depth, that JSON would write as `null`. */
function nonFiniteIn(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? undefined : value;
  if (value === null || typeof value !== 'object') return undefined;
  for (const v of Object.values(value)) {
    const bad = nonFiniteIn(v);
    if (bad !== undefined) return bad;
  }
  return undefined;
}

/** A loop count as a clip holds it: an endless count is written as `true`, the same policy. */
const loopOr = (loop: boolean | number | undefined, problem: string) =>
  loop === Infinity ? true : typeof loop === 'number' ? finiteOrThrow(loop, problem) : loop;

function easingOf(spec: KeyEasing | undefined, where: string): ClipKey['easing'] {
  if (spec === undefined || typeof spec === 'string') return spec;
  if (isBlitsEasing(spec)) {
    try {
      resolveKeyEasing(spec);
    } catch (err) {
      throw new Error(`toClip: ${where} eases a key by ${JSON.stringify(spec)}, which blits refuses: ${(err as Error).message}`);
    }
    return JSON.parse(JSON.stringify(spec)) as BlitsEasing;
  }
  if (typeof spec !== 'function') {
    if (!spec.bezier.every(Number.isFinite)) throw new Error(`toClip: ${where} eases a key by bezier points JSON cannot hold: ${spec.bezier.join(', ')}.`);
    return { bezier: [...spec.bezier] as BezierEasing['bezier'] };
  }
  const name = EASING_NAMES.get(spec);
  if (!name) throw new Error(`toClip: ${where} eases a key by a function that is not a built-in; name it or use bezier points.`);
  return name;
}

const keysToClip = (keys: readonly Keyframe<unknown>[], where: string): ClipKey[] => keys.map((k) => {
  if (!isClipValue(k.value, true)) throw new Error(`toClip: ${where} holds a value JSON cannot round-trip, at t = ${k.t}.`);
  return defined<ClipKey>({ t: finiteOrThrow(k.t, `${where} has a key at t = #`), value: tagTypedArrays(k.value) as ClipValue, easing: easingOf(k.easing, where), handles: handlesOf(k.handles, where, k.t), back: k.back, id: k.id });
});

function weightToClip({ weight, weightName }: Pick<SampledTrack<unknown>, 'weight' | 'weightName'>, where: string): ClipSampledTrack['weight'] {
  if (weight === undefined) return undefined;
  if (typeof weight === 'number') return finiteOrThrow(weight, `${where} has a weight of #`);
  if (typeof weight !== 'function') return keysToClip(weight, `${where}'s weight`);
  if (weightName === undefined) throw new Error(`toClip: ${where} has a function for its weight and no weightName.`);
  return weightName;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function sampledToClip(track: SampledTrack<any>, where: string): ClipSampledTrack {
  if (track.onTick) throw new Error(`toClip: ${where} has an onTick, which a clip cannot hold; move the value with a target.`);
  if (track.target && track.targetName === undefined) throw new Error(`toClip: ${where} has a target and no targetName.`);
  if (track.interpolator) throw new Error(`toClip: ${where} has an interpolator, which a clip cannot hold.`);
  if (track.interpolate && track.interpolateName === undefined) throw new Error(`toClip: ${where} has an interpolate and no interpolateName.`);
  return defined<ClipSampledTrack>({
    kind: 'sampled',
    label: track.label,
    target: track.targetName,
    keys: keysToClip(track.keys, where),
    interpolate: track.interpolateName,
    weight: weightToClip(track, where),
    axes: track.axes && ([...track.axes] as ClipSampledTrack['axes']),
    composite: track.composite,
    pace: track.pace,
    face: track.face && defined<TrackFace>({ offset: track.face.offset === undefined ? undefined : finiteOrThrow(track.face.offset, `${where} faces with an offset of #`) }),
  });
}

/** A key's handles as data, refused where a number is not finite. */
function handlesOf(h: KeyHandles | undefined, where: string, t: number): KeyHandles | undefined {
  if (h === undefined) return undefined;
  const side = (v: readonly number[] | undefined): number[] | undefined => {
    if (v === undefined) return undefined;
    if (!v.every(Number.isFinite)) throw new Error(`toClip: ${where} has a key at t = ${t} with a handle JSON cannot hold.`);
    return [...v];
  };
  return defined<KeyHandles>({ in: side(h.in), out: side(h.out) });
}

/** A nested track's rate, loop and remap as data, refused where JSON cannot hold them. */
function retimingToClip(track: TimelineTrack, where: string): Pick<ClipTimelineTrack, 'rate' | 'loop' | 'remap'> {
  const { rate, loop, remap } = track;
  if (typeof remap?.curve === 'function') throw new Error(`toClip: ${where} remaps its clock by a function; name an easing or give its points.`);
  const bad = nonFiniteIn(remap?.curve);
  if (bad !== undefined) throw new Error(`toClip: ${where} remaps its clock along a curve holding ${bad}, which JSON cannot hold.`);
  return {
    rate: rate === undefined ? undefined : finiteOrThrow(rate, `${where} plays at a rate of #`),
    loop: loopOr(loop, `${where} loops # times`),
    remap: remap && defined<ClipRemap>({
      ...remapCopy(remap),
      window: remap.window && [finiteOrThrow(remap.window[0], `${where}'s remap window opens at #`), finiteOrThrow(remap.window[1], `${where}'s remap window closes at #`)],
      length: remap.length === undefined ? undefined : finiteOrThrow(remap.length, `${where}'s remap lasts #`),
    }),
  };
}

function trackToClip(track: Track, index: number): ClipTrack {
  const where = `track "${track.label ?? index}"`;
  if (track.kind === 'timeline') {
    if (track.shown && track.shownName === undefined) throw new Error(`toClip: ${where} has a shown target and no shownName.`);
    const { window } = track;
    return defined<ClipTimelineTrack>({
      kind: 'timeline', label: track.label, at: finiteOrThrow(track.at, `${where} is at #`), timeline: timelineToClip(track.timeline, `${where}'s`),
      window: window && [finiteOrThrow(window[0], `${where}'s window opens at #`), endlessOr(window[1], `${where}'s window closes at #`)],
      restores: track.restores,
      shown: track.shownName,
      ...retimingToClip(track, where),
    });
  }
  if (track.kind === 'sampled') return sampledToClip(track, where);
  return defined<ClipEventTrack>({
    kind: 'event',
    label: track.label,
    events: track.events.map((e) => {
      if (e.name === undefined) throw new Error(`toClip: ${where} has an event with no name, at t = ${e.t}.`);
      if (e.data !== undefined && !isClipValue(e.data, false)) throw new Error(`toClip: ${where} carries data JSON cannot round-trip, at t = ${e.t}.`);
      return defined({ t: finiteOrThrow(e.t, `${where} has an event at t = #`), name: e.name, data: e.data as ClipValue | undefined });
    }),
  });
}

function timelineToClip(timeline: { readonly tracks: readonly Track[]; readonly duration?: number }, whose: string): ClipTimeline {
  const { duration } = timeline;
  return defined<ClipTimeline>({
    tracks: timeline.tracks.map(trackToClip),
    duration: duration === undefined ? undefined : endlessOr(duration, `${whose} duration is #`),
  });
}

/**
 * A live timeline as a clip: `{ tracks, duration, loop }` as `animator.timeline` takes them, or
 * `{ tracks: handle.tracks(), duration: handle.duration(), loop }` off a running one; without its
 * duration, a timeline that runs past its last track's end comes back as a clip that stops there.
 * Pass the `loop` it was created with: `handle.loop()` answers the passes left, not the count set.
 * An endless count (`Infinity`) is written as `true`. Each track is written by the names it
 * carries (`targetName`, `interpolateName`, an event's `name`), which `bindClip` sets and a
 * track written by hand can set too. A typed array in a key's value is written tagged.
 * Throws, naming the track, on anything a clip cannot hold: a function with no name, an
 * `onTick`, or a value JSON would not read back, a time, duration or weight that is not finite among them.
 */
export function toClip(timeline: Omit<BoundClip, 'tracks'> & { readonly tracks: readonly Track[] }): Clip {
  const { ranges } = timeline;
  const loop = loopOr(timeline.loop, 'the timeline loops # times');
  for (const [name, [a, b]] of Object.entries(ranges ?? {})) {
    finiteOrThrow(a, `the range "${name}" starts at #`);
    finiteOrThrow(b, `the range "${name}" ends at #`);
  }
  return defined<Clip>({ version: 1, ...timelineToClip(timeline, "the timeline's"), loop, ranges: rangesCopy(ranges) });
}
