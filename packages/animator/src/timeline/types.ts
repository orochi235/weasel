import type { KeyHandles, KeyPace, Remap } from '@msb235/blits';
import type { AxisName, AxisRef } from '../axisNames';
import type { Target } from '../target';
import type { HoldComposite } from '../targetTypes';
import type { AnimationHandle, Interpolate, InterpolatorFactory } from '../types';
import type { KeyEasing } from './keyEasing';

/** One keyframe. `easing` shapes the approach INTO this key from the previous
 *  one, so the first key's easing is never consulted. */
export interface Keyframe<T> {
  /** Time within the track's timeline, in ms. */
  t: number;
  value: T;
  /** A function, the name of a built-in, cubic-bezier control points, or blits' `steps` or
   *  `linear` (CSS's `steps()` and `linear()`). */
  easing?: KeyEasing;
  /** Where a track of number lists travels a curve through this key: offsets, in the axes the
   *  track lerps in, of the control points it arrives by (`in`) and leaves by (`out`), as blits'
   *  `Keyframe.handles` takes them. A segment with neither end's handle runs straight, as
   *  does every segment on a target with a quaternion among its axes. */
  handles?: KeyHandles;
  /** Reached going backward along the track's path, so a `face` keeps to the path's own way there rather than the
   *  track's, as SMIL's `keyPoints` run back. */
  back?: boolean;
  /** Names this key across a consumer's edits: an editor dragging it follows the key with this id through a list that
   *  was copied or reordered, and ends the drag when none has it. Without one, an editor follows the key object, else
   *  its place while the list keeps its length. */
  id?: string;
}

/** A track sampled as a pure function of the playhead. Scrubbing one is free
 *  and order-independent. Give it `onTick`, a `target`, or both. */
export interface SampledTrack<T, N extends string = AxisName<T>> {
  kind: 'sampled';
  label?: string;
  /** Sorted ascending by `t`. Of keys sharing a time, the last in the array is
   *  the value at exactly that time. */
  keys: Keyframe<T>[];
  /** Required unless the track has a `target`, or every key's value is a number, a number
   *  array or a plain object of numbers, all of one shape; those are lerped field by field. */
  interpolate?: Interpolate<T>;
  /** Built once per segment and cached. Takes precedence over `interpolate`. */
  interpolator?: InterpolatorFactory<T>;
  /** Told each sampled value, at any playhead. Optional beside a `target`. */
  onTick?: (value: T) => void;
  /**
   * A value for the track to move. While the playhead is within the track's keys, the target
   * shows the sampled value in place of its committed one, as under `animator.hold`, with
   * what an animation on the target shows apart from its destination added on top. Once the playhead is past the last key, or the
   * timeline finishes or is canceled, the target keeps the value it was showing; before the
   * first key the track leaves the target alone.
   *
   * With no `interpolate` or `interpolator`, the track is sampled in the target's axes: each
   * axis lerps on its own, an angle axis the short way round from the key before, and every
   * sample is a value the axes built, a key's own included.
   */
  target?: Target<T, N>;
  /** What `target` goes by in a clip, for `toClip` to write and a `ClipBinder` to resolve.
   *  A target has no name of its own. */
  targetName?: string;
  /** What `interpolate` goes by in a clip, as `targetName` is for `target`. */
  interpolateName?: string;
  /** The track's share among the target's holds, as `HoldOptions.weight`: a number, a function read each frame, or
   *  keyframes on the track's own clock, eased as `keys` are and standing at the first before it and the last after
   *  it. An easing that overshoots is held to 0..1, as any weight is. Default 1. */
  weight?: number | (() => number) | Keyframe<number>[];
  /** What a function `weight` goes by in a clip, as `targetName` is for `target`. */
  weightName?: string;
  /** The axes of the target the track holds, by name or by index, as `HoldOptions.axes`.
   *  Default: every axis. A clip carries them as they are written here. */
  axes?: readonly NoInfer<AxisRef<T, N>>[];
  /** How the track's hold lays over the holds on its target before it, as `HoldOptions.composite`.
   *  Default: mixed with them by weight. A clip carries it as it is. */
  composite?: HoldComposite;
  /** How a track of number lists keeps its speed along its keys, as blits' `KeysOptions.pace`:
   *  `'stop'` covers equal distance in equal time within each segment, `'path'` travels the whole
   *  path at one speed. Default: a curved segment moves by its curve's own parameter. */
  pace?: KeyPace;
  /** Turns the track's subject to face the way it travels, as blits' `KeysOptions.face` and SVG's
   *  `rotate="auto"` do. Each value is a list whose first two numbers are a point, `[x, y]` (in the
   *  target's axes, where it has a target), and whose third is the angle written: the direction the
   *  points head in along their path, curved by `handles` and kept by `pace`, in degrees, plus
   *  `offset`. A key's own third number is not read. Needs a track sampled in axes, with no
   *  `interpolate` or `interpolator`. */
  face?: TrackFace;
}

/** {@link SampledTrack.face}. */
export interface TrackFace {
  /** Added to the angle, in degrees: 180 faces backward, as `rotate="auto-reverse"`. Default 0. */
  offset?: number;
}

/** A clock that events are booked against, reading in ms. An `AudioEngine`
 *  from `@weasel-js/audio` is one. */
export interface TimelineClock {
  now(): number;
}

/** What `book` hands back so the booking can be retracted. A `VoiceHandle` from
 *  `@weasel-js/audio` is one. */
export interface EventBookingHandle {
  stop(): void;
}

/** One entry on an `EventTrack`. Give it `fire`, `book`, or both. */
export interface TimelineEvent {
  /** Time within the track's timeline, in ms. */
  t: number;
  /** What the event goes by in a clip: a `ClipBinder` turns it and `data` into `fire` and
   *  `book`. */
  name?: string;
  /** Carried with `name` into a clip. Anything JSON holds. */
  data?: unknown;
  /** Runs on the frame that crosses the edge, told how far behind the frame it
   *  was crossed, in ms — never negative, and measured against `duration` on
   *  the loop seam, where the outgoing lap's tail fires after the wrap. */
  fire?: (lateBy: number) => void;
  /** Runs up to `booking.lookahead` before the edge on a timeline with a
   *  `booking`, once per crossing, with the `booking.clock` time the edge lands
   *  at — never earlier than that clock's `now()`. A returned handle is stopped
   *  if a pause, seek, rate change, loop change, edit or cancel invalidates the
   *  booking before the clock reaches `when`; the event is then booked again
   *  wherever playback next reaches it. A booking with no handle stands. */
  book?: (when: number) => EventBookingHandle | void;
}

/** A track of edge crossings, in forward playback only — a `seek` neither
 *  fires nor books the span it skips. An event the playhead is sitting on,
 *  after a seek or at the start, fires when playback next advances from there
 *  and never while paused. */
export interface EventTrack {
  kind: 'event';
  label?: string;
  /** Sorted ascending by `t`. */
  events: TimelineEvent[];
}

/** How a timeline books its events against an outside clock. */
export interface EventBooking {
  clock: TimelineClock;
  /** How far ahead of the playhead to book, in clock ms. Default 100. An event
   *  first reached later than this — after a frame longer than it — books late. */
  lookahead?: number;
  /** An event first reached more than this many clock ms after its edge is
   *  skipped instead of booked late. Default `Infinity`. */
  maxLate?: number;
}

/** A nested timeline, evaluated at `playhead - at`. Children are NOT registered
 *  with the animator separately; the parent evaluates them. */
export interface TimelineTrack {
  kind: 'timeline';
  label?: string;
  at: number;
  timeline: NestedTimeline;
  /**
   * Where it exists, `[in, out)` in the parent's time, as a Lottie layer's in and out points: outside
   * it no track of it is sampled, and its targets are let go. Without one it plays throughout.
   */
  window?: readonly [number, number];
  /**
   * Whether its targets go back to what they showed before it once its `window` closes, and past any
   * track's last key, rather than keeping the last value it moved them to.
   */
  restores?: boolean;
  /** Held at 1 inside `window` and 0 outside it: what hides the thing that does not exist then. */
  shown?: Target<number>;
  /** `shown`'s name, so `toClip` can write it. */
  shownName?: string;
  /**
   * Its clock's rate against its parent's, as a blits voice's `rate`: 2 plays it twice as fast, and
   * below 0 plays it backward from its end. Default 1.
   */
  rate?: number;
  /** Passes of it the parent plays, as a blits voice's `loop`: `true` for good, `n` that many. Default one. */
  loop?: boolean | number;
  /**
   * Its clock run through a blits remap: each pass plays `window` of its own time (default all of
   * it) along `curve` over `length` ms, so it can play a slice, freeze, reverse or scrub as a
   * Lottie precomp's time remap does. Its events fire where its clock runs forward, and are booked
   * ahead for when it reaches them, each forward stretch of a curve that turns back included.
   */
  remap?: Remap;
}

/** Any track a timeline can hold. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Track = SampledTrack<any> | EventTrack | TimelineTrack;

/** What a child timeline may declare. The parent owns playback, so `loop`,
 *  `autoplay`, `onDone` and `cancelKey` have no meaning below the root. */
export interface NestedTimeline {
  tracks: Track[];
  /** Defaults to the largest end time across `tracks`. Below 0 it is 0; `NaN` throws a `RangeError`. */
  duration?: number;
}

/** What `animator.timeline` takes: a root timeline, which owns playback. */
export interface TimelineOptions extends NestedTimeline {
  /** Passes, as a clock counts them: `true` endless, `false` one, `n` that many. Default false.
   *  A count that is not a whole number throws a `RangeError`, here and in `setLoop`. */
  loop?: boolean | number;
  /** Default true. When false the timeline registers but holds at t=0 until resumed. */
  autoplay?: boolean;
  /** Called when playback reaches the end of its last lap. */
  onDone?: () => void;
  /** Any new animation passed the same `cancelKey` cancels this one. */
  cancelKey?: string;
  /** Names this timeline in `animator.watch` events and `animator.live()`. */
  label?: string;
  /** Books each event's `book` against a clock the timeline does not own, so a
   *  consumer on that clock lands it at its true sub-frame time. The frame
   *  clock's mapping onto it is smoothed each frame and resynced on a jump. */
  booking?: EventBooking;
}

/** What `animator.timeline` returns: playback control plus live editing. */
export interface TimelineHandle extends AnimationHandle {
  /** Move the playhead. Fires no event itself, at any depth; an event exactly
   *  at `t` fires when playback next advances. Sampled tracks are sampled at
   *  `t` at once, and a target they hold reads and shows the new value before `seek` returns, so a
   *  render made right after it draws `t`. A `t` before
   *  0 lands on 0, and one past `duration` on `duration` unless laps are left. Throws on a `t`
   *  that is not finite. */
  seek(t: number): void;
  /** Change the loop policy. `true` loops forever, `n` allows n passes counting
   *  the one under way, `false` stops at `duration`. Sets policy only — a timeline already parked
   *  at `duration` does not restart, because `rearm` declines to revive one.
   *  Rewind it with `seek(0)` and `resume()` to play it again. */
  setLoop(loop: boolean | number): void;
  /** The loop policy as it now stands: `true` endless, `false` stopping at
   *  `duration`, `n` for n passes left counting the one under way. A finite
   *  count falls as passes end, matching what `setLoop` takes. */
  loop(): boolean | number;
  /** Takes a checkpoint of the whole position and answers a function putting the timeline back at it, as often as
   *  it is called: the playhead, the lap it is in and the laps it has left, whether it has finished (so a timeline
   *  that had finished does not call `onDone` again), and how far its events have fired (so an event at the restored
   *  time does not fire again). Its tracks are sampled there at once, as after `seek`. A run of seeks that each start
   *  from the checkpoint measures every time from the same lap. Pausing, resuming and the time scale are not undone. */
  checkpoint(): () => void;
  /** Current playhead in ms. */
  time(): number;
  duration(): number;
  tracks(): readonly Track[];
  /** Run `fn`, then recompute duration, drop cached interpolators, sample the
   *  tracks again where the playhead stands, and notify.
   *  Every mutation must go through this — an edited keyframe otherwise keeps
   *  interpolating toward its old value with no visible error. */
  edit(fn: () => void): void;
  /** Notified after each `edit`. Returns an unsubscribe. */
  subscribe(cb: () => void): () => void;
  /** Notified when playback changes other than by time passing: `pause`,
   *  `resume`, `seek`, `setTimeScale`, `setLoop`, a cancel, and the playhead
   *  reaching the end. What a view of the playhead listens to, so a change
   *  made elsewhere reaches it. Returns an unsubscribe. */
  subscribePlayback(cb: () => void): () => void;
  /** Whether it was canceled, by `cancel`, its `cancelKey`, or `cancelAll`. A canceled timeline
   *  never plays again, and its `isPaused` keeps reporting the playback last asked for. */
  isCanceled(): boolean;
  /** Whether the playhead moves on its own as things stand: not canceled, paused, held at a
   *  zero rate, or stopped at the end it plays toward. A loop turned on after the last pass ended
   *  does not set it moving again. The animator-wide pause is not counted. */
  advancing(): boolean;
  /** Whether it plays toward 0: its own time scale's sign, a zero one's included (`-0` is backward), turned
   *  around while the animator plays every animation backward. */
  playsBackward(): boolean;
}
