import type { AnimationHandle, AnimationInfo, AnimationKind } from '../types';
import type { TargetState } from '../target';
import type { Codec } from './codec';
import type { TargetBook } from './offsets';
import type { Timed } from './timers';

/** Where a target stands: its committed value's axes, and what waits beside its holds, null for nothing. */
export interface Standing {
  readonly committed: number[];
  readonly beside: readonly number[] | null;
}

/** One row of the animator's table. */
export interface ActiveAnimation extends Timed {
  id: number;
  kind: AnimationKind;
  cancelKey?: string;
  label?: string;
  /** The target it moves, where it has one. */
  target?: TargetState;
  /** Interrupts only the holders of its key on its own `target`: `interrupt: 'target'`. */
  targetOnly?: boolean;
  /** Built the first time something reports on this entry, then shared. */
  info?: AnimationInfo;
  /** 0–1 where the animation has an end to measure against. */
  progress?(virtualNow: number): number;
  /** Its `end` is reported, though the entry stays on the table until the
   *  frame's ticks are done. */
  ended?: boolean;
  /** Its tick answered finished this frame, and the frame has yet to report its `end`. A cancel
   *  meanwhile finishes it instead. */
  finishing?: boolean;
  /** Handed to the browser's compositor, which shows it with no tick of its own. */
  compositor?: boolean;
  /** It changes nothing from one frame to the next, so the frame loop need not run for it. */
  idle?: boolean;
  /** Paused by its own handle or key. */
  paused: boolean;
  /** Set by its own handle or key. */
  timeScale: number;
  /** Paused by a composite it plays under, whatever its own handle says. */
  heldPaused: boolean;
  /** The time scales of the composites it plays under, multiplied. */
  heldScale: number;
  /** Its own clock, in virtual ms, as it stood when the animator's clock read `anchor`. Between
   *  the two it runs at its own rate, so no frame has to advance it. Unread where it is `voiced`. */
  base: number;
  anchor: number;
  /** Its clock is its voices': the codec keeps it, under its id. */
  voiced: boolean;
  /** Where a voiced clock woke for its `due`, below which it reads no lower while it plays forward. */
  floor: number;
  /** Counts registrations: a frame ticks in this order. */
  seq: number;
  /** Where its clock starts, in virtual ms: its end, for one started there to play backward.
   *  Default 0. */
  startAt?: number;
  /** Ticked every frame for playing backward, where it would otherwise wait for its `due`. */
  rewinding: boolean;
  /** Returns true when finished. Called once per frame with the current
   *  virtual-ms timestamp and the effective scale it advanced at this frame. */
  tick(virtualNow: number, scale: number): boolean;
  /** Runs once its `end` is reported, after every animation has ticked that frame, ahead of its
   *  leaving the table: its `onDone`, where its tick ended it on its own. */
  onFinish?(): void;
  /** Where it has nothing to do each frame: the time on its own clock, in virtual ms, that
   *  `tick` is first called at. It is called every frame from then until it finishes.
   *  `Infinity` for one that never needs a tick. */
  due?: number;
  /** Called when the animation is canceled, and stops its voices. Skips onDone. With `commit`
   *  false, a target it moves is left at its committed value. */
  onCancel?(commit?: boolean): void;
  /** Where its `target` would stand were it canceled now, from `at`, where it stands without it. Reads only.
   *  Absent where canceling it leaves the target standing where it did. */
  stopsAt?(at: Standing): Standing;
  /** Called when its pause state or time scale is set, by handle or by key or by a composite it
   *  plays under, and when the animator turns direction. `paused` and `timeScale` are its own and
   *  theirs together. `rate` is what its voices play at: 0 while paused, below 0 backward. */
  onRate?(paused: boolean, timeScale: number, rate: number): void;
  /** Called after `onRate` when what the composites above it leave it changes. */
  onHeld?(): void;
}

export type AnimationSeed =
  Omit<ActiveAnimation, 'finishing' | 'paused' | 'timeScale' | 'heldPaused' | 'heldScale' | 'base' | 'anchor' | 'voiced' | 'floor' | 'seq' | 'rewinding' | keyof Timed>
  & {
    /** Registers under an existing `cancelKey` without canceling whoever
     *  holds it. For an animation re-registering itself — a revived
     *  timeline — which is not a new claim on the key. */
    keepExisting?: boolean;
  };

/** What the animator hands each primitive it builds. */
export interface AnimationContext {
  readonly codec: Codec;
  readonly targets: TargetBook;
  nextId(): number;
  /** Whether `nextId` has answered `id`: an id this animator never issued names another's animation. */
  issued(id: number): boolean;
  /** Whether an animation starting now starts at its end, to play backward: a loop run back
   *  is starting the pass before. One with no end starts at its start all the same. */
  atEnd(): boolean;
  /** Runs `start`, with `atEnd` answering `end` for whatever it starts, and what it starts
   *  forward starting `ahead` ms into itself, as though started that long ago. */
  starting<T>(end: boolean, start: () => T, ahead?: number): T;
  /** How far into itself an animation starting now starts, in virtual ms: what `starting` set. */
  ahead(): number;
  /** Seeds the codec's clock where `register` seeds a call's, so both charge the same wait. */
  seedClock(): void;
  register(seed: AnimationSeed): AnimationHandle;
  /** Whether `id` is still on the table. */
  has(id: number): boolean;
  /** Leaves `id` unticked until its clock has run `ms` more, for one whose `tick` has nothing
   *  to do before then. From then it is ticked every frame, as past its `due`. */
  sleep(id: number, ms: number): void;
  /** Takes `id` off the table as finished, for one that ends outside its own tick: reports its
   *  `end`, then runs its `onFinish`. */
  finish(id: number): void;
  /** Says a voice on `target` reads something that changed outside the frame's own reading. It
   *  is read again once the frame's ticks are done; with `now`, or between frames, at once. */
  touch(target: TargetState, now?: boolean): void;
  /** Asks for a frame, where one is not running: something it shows has changed. */
  wake(): void;
  /** Runs `cb` once the ticks of the frame running, or else of the next, are done. Answers what
   *  takes it back before then. */
  afterFrame(cb: () => void): () => void;
  /** Whether `id`'s clock stands still: it, or the whole animator, is paused. */
  paused(id: number): boolean;
  /** True once the host has unmounted; logs the first time. */
  tripwire(): boolean;
  /** Says `id` threw outside its own tick, from a voice or a hold a frame read: the frame
   *  retires it as it does one whose tick threw. */
  fail(id: number, error: unknown): void;
  /** Retires whoever holds `key` as interrupted by `by`, ahead of `by`'s own registration. The
   *  voices they stop play on until `by` registers, so a spring of `by`'s cued first can take them
   *  over with blits' `replaces`. */
  interrupt(key: string, by: AnimationSeed): void;
  /** Runs `start`, a call that may interrupt and then register, and ends whatever its interrupts
   *  left parked once it returns or throws: registering flushes them, and a throw before then must too. */
  claim<R>(start: () => R): R;
  /** The axes `s` would stand at, as {@link takeUp} reads them, once `interrupt(key)` had stopped what holds `key`;
   *  null where nothing does. Stops nothing. What an `onCancel` or the target's setter makes of it is not foreseen. */
  standing(key: string, s: TargetState): number[] | null;
}

/** Commits `value` on `s`, just attached; a setter that throws leaves `s` as it was found. */
export function commitOrLeave(ctx: AnimationContext, s: TargetState, value: unknown): void {
  try {
    s.set(value);
  } catch (error) {
    ctx.targets.detach(s);
    throw error;
  }
}
