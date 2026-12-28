import type { KeyHandles, KeyPace, Remap } from '@msb235/blits';
import type { BezierEasing, EasingName } from '@weasel-js/geom';
import type { BlitsEasing } from './keyEasing';
import type { Target } from '../target';
import type { HoldComposite } from '../targetTypes';
import type { Interpolate } from '../types';
import type { NestedTimeline, TimelineEvent, TimelineOptions, TrackFace } from './types';

/** A value a clip can hold: what `JSON.stringify` writes and `JSON.parse` reads back. The
 *  object arm is any object, so a pose typed by an interface is one; `toClip` is what refuses
 *  a member JSON cannot round-trip. An object's `undefined` members are left out, as JSON
 *  leaves them. */
export type ClipValue = number | string | boolean | null | ClipValue[] | object;

/** A keyframe as data. Its easing is a built-in's name, bezier control points, or blits' `steps`
 *  or `linear`. */
export interface ClipKey {
  t: number;
  /** A typed array in the live key's value, as a `Path` has, is held as a `TaggedTypedArray`
   *  from `@weasel-js/geom`: `{ __ta: 'f32', data: [...] }`. `bindClip` makes it the array again. */
  value: ClipValue;
  easing?: EasingName | BezierEasing | BlitsEasing;
  /** `Keyframe.handles`. */
  handles?: KeyHandles;
  /** `Keyframe.back`. */
  back?: boolean;
  /** `Keyframe.id`. */
  id?: string;
}

/** A `SampledTrack` as data: what it moves and how it interpolates are names. */
export interface ClipSampledTrack {
  kind: 'sampled';
  label?: string;
  /** Resolved by `ClipBinder.target`. A track with none is sampled and moves nothing. */
  target?: string;
  keys: ClipKey[];
  /** Resolved from `ClipBinder.interpolate`. Without one the track is sampled in its
   *  target's axes, or field by field. */
  interpolate?: string;
  /** The track's share of its target: a number, or a name for `ClipBinder.weight` to resolve
   *  into a function read each frame, as a crossfade's is, or keyframes of numbers, as `SampledTrack.weight` takes
   *  them. */
  weight?: number | string | ClipKey[];
  /** The part of the target the track holds: the target's names for its axes, a rig's joints
   *  among them, or positions in its axes where it has no names. */
  axes?: number[] | string[];
  /** `SampledTrack.composite`. */
  composite?: HoldComposite;
  /** `SampledTrack.pace`. */
  pace?: KeyPace;
  /** `SampledTrack.face`. */
  face?: TrackFace;
}

/** An `EventTrack` as data: each event is a name and what to carry with it. */
export interface ClipEventTrack {
  kind: 'event';
  label?: string;
  events: { t: number; name: string; data?: ClipValue }[];
}

/** A `TimelineTrack` as data. */
export interface ClipTimelineTrack {
  kind: 'timeline';
  label?: string;
  at: number;
  timeline: ClipTimeline;
  /** `TimelineTrack.window`: `[in, out)` in the parent's time, an out of `null` never closing it, as JSON writes `Infinity`. */
  window?: [number, number | null];
  /** `TimelineTrack.restores`. */
  restores?: boolean;
  /** The binder's name for `TimelineTrack.shown`. */
  shown?: string;
  /** `TimelineTrack.rate`. */
  rate?: number;
  /** `TimelineTrack.loop`. */
  loop?: boolean | number;
  /** `TimelineTrack.remap`, its curve a name or points rather than a function. */
  remap?: ClipRemap;
}

/** A blits `Remap` as data: its curve is an easing's name or shape, never a function. */
export interface ClipRemap {
  window?: [number, number];
  curve?: Exclude<NonNullable<Remap['curve']>, (u: number) => number>;
  length?: number;
}

/** Any track a clip can hold. */
export type ClipTrack = ClipSampledTrack | ClipEventTrack | ClipTimelineTrack;

/** A `NestedTimeline` as data. */
export interface ClipTimeline {
  tracks: ClipTrack[];
  /** Without one, its tracks' end; `null` for good, as JSON writes `Infinity`. */
  duration?: number | null;
}

/** A timeline as data: what `JSON.stringify` can write, `bindClip` can play, and `toClip`
 *  can read back off a live timeline. */
export interface Clip extends ClipTimeline {
  version: 1;
  /** Passes, as `TimelineOptions.loop` counts them: `true` endless, `false` one, `n` that many. */
  loop?: boolean | number;
  /**
   * Named stretches of the clip, `[start, end]` in its time, as Lottie's markers with a duration:
   * `rangeTimeline` plays or loops one by name.
   */
  ranges?: Record<string, [number, number]>;
}

/** What `bindClip` gives `animator.timeline`: the clip's tracks and duration, its loop, and its ranges. */
export interface BoundClip extends NestedTimeline {
  loop?: TimelineOptions['loop'];
  /** `Clip.ranges`, which `animator.timeline` does not read and `rangeTimeline` does. */
  ranges?: Clip['ranges'];
}

/** What turns the names in a clip into the live things a timeline plays. */
export interface ClipBinder {
  /** The target a sampled track names. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  target?(name: string): Target<any> | undefined;
  /** Interpolations by name. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  interpolate?: Readonly<Record<string, Interpolate<any>>>;
  /** The function a track's named weight stands for. */
  weight?(name: string): (() => number) | undefined;
  /** What an event does: its `fire`, its `book`, or both. */
  event?(name: string, data: ClipValue | undefined): Pick<TimelineEvent, 'fire' | 'book'> | undefined;
}
