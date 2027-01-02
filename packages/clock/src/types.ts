import type { CatchUp, Transport } from '@msb235/blits';

/**
 * What a caller declares to get a clock: how long a pass runs, how many
 * passes, and how it opens. Shaped like a blits voice spec.
 */
export interface ClockSpec {
  /** ms per pass. Omitted, the run never ends. `Clock.duration` changes
   *  it later, for a run whose length follows its content. */
  duration?: number;
  /** Passes: `true` endless, `false` one, `n` that many. Default `false`. */
  loop?: boolean | number;
  /** The rate it opens at; `0`, the default, opens paused. */
  rate?: number;
  /** Where a new run opens, in ms, clamped to the run; `'end'` is the end of
   *  its last pass. Default `0`. A reopened run opens where it stood. */
  start?: number | 'end';
  /** The time `elapsed` 0 is shown as, in ms. Display only: nothing in the
   *  run moves with it. Default `0`. */
  origin?: number;
  /** The unsigned speed a transport plays a paused clock at. Default `|rate|`,
   *  or `1` for a clock that opens paused. */
  speed?: number;
  /** The speeds a transport offers, unsigned. Default `CLOCK_SPEEDS`. */
  speeds?: readonly number[];
  /** Renamed `speeds` in 2.0. Typed `never` so a 1.x spec fails to compile even where excess-property checks do not
   *  run, such as a literal returned from a function. */
  rates?: never;
  /** `false` for a clock whose state is built up by running, so time can
   *  only move by running: no seek and no negative rate, and a new duration,
   *  loop, origin or declaration keeps `elapsed`, clamped to the run, rather
   *  than the pass and the time within it. Default `true`. */
  seekable?: boolean;
  /** ms a frame when the host runs the clock forward with nothing shown, which
   *  is how a still of a clock that is not seekable reaches its time. Omitted,
   *  such a still stays where the clock opens. */
  step?: number;
  /** Makes a blits mix on `transport`, the clock's own, so its mix time is
   *  `elapsed` and scrubbing and reverse reach it. The transport keeps the
   *  history, so the mix takes none of its own. Throws when the mix it makes
   *  is not on `transport`. */
  mix?: (transport: Transport) => ClockedMix;
  /** ms back from `elapsed` that a clock with a `mix` can seek, which bounds
   *  the history it keeps; a seek further back lands on the earliest time
   *  kept, though a `reset` still starts the run over, and a new `duration`, `loop`, declaration or override that
   *  ends the run before the earliest time kept makes the mix again, so what was cued on it is gone. Default: the run's
   *  length when it ends, else two passes, else one minute, and longer once the run is made longer; `Infinity` keeps
   *  it all. Ignored without a `mix`, which seeks anywhere. */
  keep?: number;
  /** ms of the run between the copies a `mix`'s history keeps of a patch's state. A seek back restores the nearest
   *  copy and steps on from it in one step, so a patch stepped by the frame's gap lands only near where it stood;
   *  at or under the frame's length it lands exactly there, for a copy a frame. Default: blits' own, 200. */
  keepEvery?: number;
  /** How a patch that steps catches a subject up over frames it was not read in, for every voice on the `mix` that does
   *  not say: `'frames'` steps it once for each, as if it had been read all along, as far back as `keep` reaches.
   *  Default: blits' own, `'exact'`, one step over the whole gap. Ignored without a `mix`. */
  catchUp?: CatchUp;
}

/** What a clock needs of the blits `Mix` that `ClockSpec.mix` makes. */
export interface ClockedMix {
  readonly now: number;
}

/**
 * A run of time. A position (`elapsed`) moved by a signed `rate`, synced by a
 * frame loop once a frame. Named after blits' owner handle and `Ticked`, so a
 * blits ticker can drive one and blits voices can play under it.
 */
export interface Clock {
  /** ms the run has played, rate applied, counted across passes. */
  readonly elapsed: number;
  /** Which pass `elapsed` falls in, 0 first; the last once the run is over. */
  readonly pass: number;
  /** How far through its pass, 0 to 1. Once the run is over, where its last pass ends: 1, or the part of a pass a
   *  fractional `loop` leaves (0.5 for `loop: 2.5`); `ended` says the run is over. 0 with no duration. */
  readonly phase: number;
  /** ms per pass; `Infinity` for a run that never ends. A write keeps `pass`
   *  and `phase`, so the playhead holds its place in the content. One that ends the run before the earliest time a
   *  `mix`'s history keeps makes the mix again (see `ClockHandle.mix`). A written duration stands in for the declared
   *  one until a declaration changes the duration: an override that names none, lifting an override, and a
   *  declaration that keeps its duration all leave it. An active duration override takes precedence over a write. */
  duration: number;
  /** The time `elapsed` 0 is shown as; display only. */
  readonly origin: number;
  /** The unsigned speed a transport plays a paused clock at. */
  readonly speed: number;
  /** The speeds a transport offers, unsigned and ascending. */
  readonly speeds: readonly number[];
  /** Whether `seek` and a negative `rate` are allowed. */
  readonly seekable: boolean;
  /** The `elapsed` a clock that is not seekable was reopened at, past its run as it now is: it stands paused at the end
   *  until a longer `duration`, `loop`, declaration, or override reaches that time, and goes there. Null once there, once
   *  the clock is played, run on, or reset, and always for a seekable clock, which `holdPosition` holds instead. */
  readonly owed: number | null;
  /** The earliest `elapsed` it can go back to now, by a `seek` or a negative rate, which stops there: 0, or for a
   *  clock with a `mix` the earliest time its history (`ClockSpec.keep`) still reaches, which moves on as it plays.
   *  A clock that is not seekable cannot go back, so its is where it stands. */
  readonly horizon: number;
  /** A finite run has played to its end. */
  readonly ended: boolean;
  /** Signed: 0 pauses and a negative rate plays backward. A write changes speed
   *  at once and replaces any ramp. */
  rate: number;
  /** Passes, as `ClockSpec.loop`. A write that shortens the run past `elapsed`
   *  keeps the time within the pass, in the last pass left; one that ends the run before the earliest time a `mix`'s
   *  history keeps makes the mix again (see `ClockHandle.mix`). */
  loop: boolean | number;
  /** A `ramp` is moving `rate`, which stays where it stood until the next sync. */
  readonly ramping: boolean;
  /** The ramp moving `rate`, as of the last sync: the rate it heads to and the real ms left; null with none. */
  readonly heading: { readonly to: number; readonly left: number } | null;
  /** Move `rate` to `to` linearly over `over` real ms; position stays continuous. An `over` of 0 or
   *  less sets the rate at once; one that is not finite throws. */
  ramp(to: number, over: number): void;
  /** Move to `elapsed` ms from the start, clamped to the run. Never runs state
   *  forward to meet it. Throws on a clock that is not seekable, and on a time
   *  that is NaN or, for a run that never ends, `Infinity`. A time on the
   *  line between two passes is the start of the later one; `'end'` stands at
   *  the end of the earlier, `phase` 1, until the clock next moves. */
  seek(elapsed: number, line?: 'start' | 'end'): void;
  /** The frame loop reports the time, once a frame. Throws a `RangeError` on one that is not finite. */
  sync(timestamp: number): void;
  /** The time between now and the next sync does not count. */
  rebase(): void;
  /** Another frame would change nothing: paused, no ramp, nothing changed since
   *  the last sync. */
  readonly inert: boolean;
  /** Called when a change needs frames again, once until the next sync. */
  onWake(fn: () => void): () => void;
  /** Called on a rate, seek or loop change, a ramp starting or settling, a `duration` write, `declare`,
   *  `override` and `reset`, and when the run ends; never per frame. */
  subscribe(fn: () => void): () => void;
}

/** Where a clock stood, as a record keeps it. */
export interface ClockPosition {
  elapsed: number;
  rate: number;
  /** Absent when the clock still ran at its declared duration; null when it was made endless since, which JSON keeps
   *  where it would write `Infinity` as null anyway. A reopen still takes a numeric `Infinity` from a store that keeps
   *  one, such as a structured clone. */
  duration?: number | null;
  /** The duration `elapsed` was counted in, ms per pass, whether or not it was declared; null for a run that never
   *  ends. Absent from a record made before it was kept. */
  measured?: number | null;
  /** The pass it stood in, as `Clock.pass` read it, so the end of one pass is not taken for the start of the next.
   *  Absent from a record made before it was kept. */
  pass?: number;
  /** The origin it showed, whether or not it was declared. Absent from a record made before it was kept. */
  shownOrigin?: number;
  /** Absent when the clock still showed its declared origin. */
  origin?: number;
  /** Absent when the clock still made its declared passes; else the loop set since, which a reopened run keeps. An
   *  endless loop is recorded `true`. */
  loop?: boolean | number;
  /** It stood at the end of a pass another follows, as `seek(…, 'end')` leaves it. */
  passEnd?: true;
  /** A ramp was moving `rate`, which a reopened run carries on, as `Clock.heading`. */
  ramp?: { to: number; left: number };
}

/** How `ClockHandle.runTo` gets there. */
export interface RunToOptions {
  /** ms of the run a frame, at most. Default `ClockSpec.step`; with neither, `runTo` throws a `RangeError`. */
  step?: number;
  /** The unsigned rate it runs at, which what hears the clock sees it play at. Default `Clock.speed`. */
  speed?: number;
  /** As `Clock.seek`'s: on the line between two passes, the start of the later (the default) or the `'end'` of the
   *  earlier, until the clock next moves. */
  line?: 'start' | 'end';
}

/** A clock, and what its host does with it. */
export interface ClockHandle {
  clock: Clock;
  /** The mix `ClockSpec.mix` made, playing on `clock`. A `reset` or `restart` makes another where the history kept no
   *  longer reaches back to where it starts, and so does a new `duration`, `loop`, declaration or override whose run
   *  ends before the earliest time kept, so the clock stands inside the run; what was cued on the old mix since it
   *  opened is gone. `clock.subscribe` hears each. */
  readonly mix: ClockedMix | null;
  /** `ClockSpec.step` as the clock opened with it: the default `runTo` steps by. Read-only, since the step belongs to
   *  the opening declaration and `declare` does not take it up; a new step is a new clock. */
  readonly step?: number | undefined;
  /** Back to where it opened, at the last declared rate — a Reset,
   *  allowed on a clock that is not seekable. A `mix` whose history (`ClockSpec.keep`) no longer reaches there is made
   *  again, so what was cued on it since it opened is gone. */
  reset(): void;
  /** Plays a run that is over again: a `reset`, but from the other end of the run for a seekable clock whose opening
   *  rate has nothing left to play where it opens: from 0 for one that opens at its end playing forward or paused,
   *  and from the end for one that opens at 0 playing backward. `direction` plays it forward (`1`) or backward (`-1`)
   *  at the opening rate's speed, whichever way that rate goes, starting from the end that direction has a run left
   *  from. `from` starts it at that `elapsed` instead, clamped to the run, a time on the line between two passes being
   *  the end of the earlier; a `mix` whose history does not reach there is made again, as for a `reset`. Throws a
   *  `RangeError` on `-1` for a clock that is not seekable, and on a `from` that is no time in its run. */
  restart(direction?: 1 | -1, from?: number): void;
  /** Plays the clock forward to `elapsed` ms from the start, clamped to the run, in frames nothing shows, and leaves
   *  it paused there, exactly. How a clock that is not seekable reaches a time: where `seek` moves there at once, this
   *  runs what is built up by running. It never goes back: a time already passed only pauses it. The host times it
   *  syncs to are its own, so the next real sync counts from nothing. A listener can restart or resume the clock
   *  when it hears the end. Throws a `RangeError` on a time that is NaN or,
   *  for a run that never ends, `Infinity`. */
  runTo(elapsed: number, options?: RunToOptions): void;
  /** Takes up `spec`'s `duration` and `loop` when each differs from the last declaration's (one kept leaves a
   *  duration written or a loop set since), its `origin` and `speed`, and its `rate` as the one `reset` opens at. A run that now ends before the earliest time a `mix`'s history keeps
   *  makes the mix again (see `mix`). Keeps the pass and the time
   *  shown within it (`origin` plus ms into the pass), clamped to the new pass
   *  and run; a run that was or becomes endless keeps its time, clamped, as
   *  assigning `duration` does (on a seekable clock, `elapsed` moves by any
   *  change of `origin`). Play state and rate are left alone. Notifies
   *  like a seek. Unlike assigning `duration`, this does not keep `phase`. Throws a `RangeError`
   *  on a run that never ends for a clock that opens at its `'end'`, or at a `start` no run that never ends reaches. */
  declare(spec: ClockSpec): void;
  /** Replaces the declared `duration` and `origin` with `span`'s, where it
   *  gives them, until called with `null`; a later `declare` changes what lies
   *  under it, not the override. A duration written to the clock since the declaration lies under it too. Keeps the
   *  pass and shown time like `declare`. */
  override(span: { duration?: number; origin?: number } | null): void;
  /** Called after each sync that moved the clock or followed a change. */
  onFrame(fn: (elapsed: number, pass: number) => void): () => void;
}
