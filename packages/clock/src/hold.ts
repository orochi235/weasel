import { passesOf, passPoint, placeOf, recordedPlace, shiftOrigin } from './place';
import { type LandingClock, seekLanding } from './seekLanding';
import type { Clock, ClockHandle, ClockPosition, ClockSpec } from './types';

/** The time `clock` shows within its pass: its origin plus how far it stands into
 *  the pass it reads as, so a time on a pass boundary shows as the end of the pass
 *  before only when the clock stands at that end, as its `phase` says. */
export function shownInPass(clock: Pick<Clock, 'origin' | 'elapsed' | 'duration' | 'pass'>): number {
  if (!Number.isFinite(clock.duration)) return clock.origin + clock.elapsed;
  return clock.origin + (clock.elapsed - clock.pass * clock.duration);
}

/** Moves `clock` to shown time `ms` within the pass it stands in, clamped to that pass: the inverse of `shownInPass`.
 *  The pass's end stands as its end, not the next pass's start, and NaN as its start. */
export function seekInPass(clock: Clock, ms: number): void {
  const within = Number.isNaN(ms) ? 0 : Math.max(ms - clock.origin, 0);
  if (!Number.isFinite(clock.duration)) {
    clock.seek(within);
    return;
  }
  // The pass's line as the clock draws it, `(pass + 1) * duration`, not the pass's start plus a duration.
  const { elapsed, end } = passPoint(clock.pass, Math.min(within, clock.duration), clock.duration);
  // A fractional loop count makes the last pass the shorter rest of the run, which ends at the run's own span.
  const span = clock.duration * passesOf(clock.loop);
  if (end || elapsed >= span) clock.seek(Math.min(elapsed, span), 'end');
  else clock.seek(elapsed);
}

/** A clock held at a time its span may not reach yet. */
export interface PlayheadHold {
  /** The time the hold waits for while the clock stands elsewhere, else null:
   *  `holdAt`'s shown time as asked, unclamped, and `holdPosition`'s elapsed on
   *  the clock's current span. */
  pending(): number | null;
  /** Stop holding. Idempotent. */
  release(): void;
}

/**
 * Pauses `handle`'s clock at `shown`, a time shown within a pass (`null`: the
 * span's start), placed in the first pass, and keeps seeking there as `declare`
 * or a `duration` write moves the span. A time past the pass's end waits at it.
 * Any other change (a rate, a ramp, a seek of someone else's) releases the hold. A
 * clock that is not seekable is never held.
 */
export function holdAt(handle: ClockHandle, shown: number | null): PlayheadHold {
  return holdWhere(
    handle,
    (clock) => {
      const within = Math.min(shown === null ? 0 : shown - clock.origin, clock.duration);
      return [within, within > 0 && within === clock.duration ? 'end' : 'start'];
    },
    // Against the elapsed it seeks, not `origin + elapsed`, which can round an ulp off `shown`.
    (clock) => (shown === null || clock.elapsed === shown - clock.origin ? null : shown),
  );
}

/** A recorded position `holdPosition` holds at. */
export type HeldPosition = Pick<
  ClockPosition,
  'elapsed' | 'passEnd' | 'duration' | 'measured' | 'origin' | 'loop' | 'pass' | 'shownOrigin'
>;

/**
 * As {@link holdAt}, but at a recorded position across the whole run, so a
 * clock of several passes comes back in the pass it stood in. A position
 * recorded under another `duration` or `origin` keeps its pass and the time it
 * showed within it. `pending` reports the `elapsed` it holds for, on the
 * clock's current span, unclamped: a time past its pass's end waits there, as
 * {@link holdAt}'s does.
 */
export function holdPosition(handle: ClockHandle, at: HeldPosition): PlayheadHold {
  const source = sourceOf(handle.clock, at);
  return holdWhere(
    handle,
    (clock) => {
      const [elapsed, line] = elapsedOn(clock, at, source(clock));
      return [elapsed, line];
    },
    (clock) => {
      const recorded = source(clock);
      const [target, , wanted] = elapsedOn(clock, at, recorded);
      return clock.elapsed === target && reaches(clock, recorded, target, wanted) ? null : wanted;
    },
  );
}

/** Where a clock opened from a declaration takes up a recorded position; see {@link positionOn}. */
export interface PlacedPosition {
  /** The position to open at, counted in the run it opens on. */
  at: ClockPosition;
  /** The run reaches where the record stood. False, `at` is as near as it comes, and `holdPosition` waits there. */
  reached: boolean;
  /** `at` is not the record as it was given, which a run of another duration or origin counted. */
  moved: boolean;
}

/**
 * Where `at`, recorded on one run, stands on a clock `createClock` opens from `spec`: in the same pass, at the time it
 * showed there, as `holdPosition` places it, or, on a clock that is not seekable, at the same `elapsed`. A position
 * counted in the same duration and origin comes back as it was given.
 */
export function positionOn(spec: ClockSpec, at: ClockPosition): PlacedPosition {
  const run = {
    duration: (at.duration === null ? undefined : (at.duration ?? spec.duration)) ?? Number.POSITIVE_INFINITY,
    origin: at.origin ?? spec.origin ?? 0,
    loop: at.loop ?? spec.loop ?? false,
  };
  const span = run.duration * passesOf(run.loop);
  const source = sourceOf(run, at)(run);
  const { pass: _pass, passEnd: _passEnd, ...rest } = at;
  const counted = { ...rest, measured: Number.isFinite(run.duration) ? run.duration : null, shownOrigin: run.origin };
  const same = source.duration === run.duration;
  if (spec.seekable === false) {
    const moved = !same || source.origin !== run.origin;
    const placed = same ? { ...at, shownOrigin: run.origin } : counted;
    return { at: moved ? placed : at, reached: at.elapsed <= span, moved };
  }
  const [target, line, wanted] = elapsedOn(run, at, source);
  const reached = reaches(run, source, target, wanted);
  if (same && source.origin === run.origin) return { at, reached, moved: false };
  // An endless run has one pass, and a time past the run is in none of its passes.
  const inPass = Number.isFinite(source.duration) && Number.isFinite(run.duration) && target <= span;
  return {
    at: {
      ...counted,
      elapsed: Math.min(Math.max(0, target), span),
      ...(inPass ? { pass: source.pass, ...(line === 'end' ? { passEnd: true as const } : {}) } : {}),
    },
    reached,
    moved: true,
  };
}

/** What placing a position reads of the run it is placed on. */
type RunSpan = Pick<Clock, 'duration' | 'origin' | 'loop'>;

/** Where a recorded position stood in its own run: the duration and origin it was counted in, the pass, how far into
 *  that pass, and whether it stood at the pass's end. */
interface Source {
  duration: number;
  origin: number;
  pass: number;
  into: number;
  end: boolean;
}

/** Resolves where `at` stood, once. A record that names its duration (`duration` or `measured`) is resolved at once;
 *  one that names neither was counted in a duration the clock's declaration gave, so it takes the clock's duration the
 *  first time the clock's run reaches its elapsed, and until then follows the span, as a hold waiting for a longer run
 *  must. An origin the record does not name is the one `start` shows as the hold begins. */
function sourceOf(start: RunSpan, at: HeldPosition): (clock: RunSpan) => Source {
  const origin = at.shownOrigin ?? at.origin ?? start.origin;
  // A null for either is a run that never ends.
  const measured = at.measured === null ? Number.POSITIVE_INFINITY : at.measured;
  const named = at.duration === null ? Number.POSITIVE_INFINITY : (at.duration ?? measured);
  let fixed: Source | null = named === undefined ? null : split(at, named, origin, start);
  return (clock) => {
    if (fixed) return fixed;
    const now = split(at, clock.duration, origin, clock);
    if (at.elapsed <= clock.duration * passesOf(clock.loop)) fixed = now;
    return now;
  };
}

/** `at` split into its pass and the time into it, counted in `duration`, on `clock`'s run (`recordedPlace`). */
function split(at: HeldPosition, duration: number, origin: number, clock: RunSpan): Source {
  return { duration, origin, ...recordedPlace(at, duration, passesOf(at.loop ?? clock.loop)) };
}

/** Where `source` stands on `clock`'s span: the same pass, and the same time shown in it, clamped to the pass; and
 *  where it would stand unclamped, which a pass too short or starting too late does not reach yet. */
function elapsedOn(clock: RunSpan, at: HeldPosition, source: Source): [elapsed: number, line: Line, wanted: number] {
  const line: Line = source.end ? 'end' : 'start';
  if (source.duration === clock.duration && source.origin === clock.origin) return [at.elapsed, line, at.elapsed];
  if (!Number.isFinite(source.duration) || !Number.isFinite(clock.duration)) {
    const elapsed = shiftOrigin(at.elapsed, source.origin, clock.origin);
    return [elapsed, line, elapsed];
  }
  const shown = shiftOrigin(source.into, source.origin, clock.origin);
  const within = Math.min(Math.max(0, shown), clock.duration);
  const { elapsed, end } = passPoint(source.pass, within, clock.duration);
  return [elapsed, end ? 'end' : 'start', within === shown ? elapsed : source.pass * clock.duration + shown];
}

function reaches(run: RunSpan, source: Source, target: number, wanted: number): boolean {
  const passes = passesOf(run.loop);
  return target === wanted && target >= 0 && target <= run.duration * passes &&
    (!Number.isFinite(source.duration) || !Number.isFinite(run.duration) || source.pass < Math.ceil(passes));
}

type Line = 'start' | 'end';

function holdWhere(
  handle: ClockHandle,
  where: (clock: Clock) => [elapsed: number, line: Line],
  wanted: (clock: Clock) => number | null,
): PlayheadHold {
  const { clock } = handle;
  let released = false;
  let placed = false;
  let unsub: (() => void) | null = null;
  let duration = clock.duration;
  let origin = clock.origin;
  let loop = clock.loop;
  let set = clock.elapsed;
  let pass = clock.pass;
  let phase = clock.phase;

  const release = (): void => {
    released = true;
    unsub?.();
    unsub = null;
  };

  const saveLanding = (): void => {
    set = clock.elapsed;
    pass = clock.pass;
    phase = clock.phase;
  };

  const place = (): void => {
    const [elapsed, line] = where(clock);
    duration = clock.duration;
    origin = clock.origin;
    loop = clock.loop;
    placed = true;
    const internal = clock as Partial<LandingClock>;
    if (internal[seekLanding]) internal[seekLanding](elapsed, line, saveLanding);
    else {
      const passes = passesOf(loop);
      set = Math.min(Math.max(clock.horizon, elapsed), duration * passes);
      ({ pass, phase } = placeOf(set, duration, passes, line === 'end'));
      clock.seek(elapsed, line);
    }
    check();
  };

  function check(): void {
    if (released) return;
    if (clock.rate !== 0 || clock.ramping) release();
    else if (clock.duration !== duration || clock.origin !== origin || clock.loop !== loop) place();
    else if (clock.elapsed !== set || clock.pass !== pass || clock.phase !== phase) release();
  }

  if (!clock.seekable) released = true;
  else {
    unsub = clock.subscribe(check);
    clock.rate = 0;
    check();
    if (!released && !placed) place();
  }

  return {
    pending: () => (released ? null : wanted(clock)),
    release,
  };
}
