import { holdPosition } from '@weasel-js/clock';
import {
  type ClockCapability,
  type ClockPosition,
  clockPosition,
  createTrialClock,
  spanOf,
  type TrialClock,
} from './trialClock';

/** The span a declaration gives, resolved: all of it that `declare` moves a clock by. */
const spanDeclared = (spec: ClockCapability) => ({
  duration: spec.duration ?? Number.POSITIVE_INFINITY,
  origin: spec.origin ?? 0,
  loop: spec.loop ?? false,
});

/** `at` as a clock declared `spec` can take it up: one that cannot run backward drops a backward rate, and a ramp to
 *  one, and keeps its place. */
function playable(spec: ClockCapability, at: ClockPosition): ClockPosition {
  if (spec.seekable !== false) return at;
  const { ramp, ...rest } = at;
  return { ...rest, rate: Math.max(at.rate, 0), ...(ramp && ramp.to >= 0 ? { ramp } : {}) };
}

/** `at` alone of a position: its time, and the side of a pass's line it is on; nothing of the run or its motion. */
const placeOf = ({ elapsed, measured, pass, passEnd }: Omit<ClockPosition, 'rate'>) => ({
  elapsed,
  measured,
  pass,
  passEnd,
});

/** Where a clock opened in place of another starts. */
export interface CarriedPosition {
  /** The place to open at, counted in the run it opens on. */
  at: ClockPosition;
  /** The stored position it still waits for, which that run does not reach; null for none. */
  waits: ClockPosition | null;
}

/**
 * Where `clock`, last declared `from`, stands, for `reopenTrialClock` to open another in its place from `spec`: the
 * place `clock.declare(spec)` would keep, worked out by declaring it on a stand-in. So the clock replaced decides how
 * a new span moves the place, whether or not the new one is seekable too. A duration or loop set on it since goes along
 * where `spec` keeps the one `from` declared. `waiting` is the stored position it still waits for, which the new clock
 * goes to or waits for in turn.
 */
export function carriedPosition(
  clock: TrialClock,
  from: ClockCapability,
  spec: ClockCapability,
  waiting: ClockPosition | null,
): CarriedPosition {
  const { seekable } = clock;
  const was = spanDeclared(from);
  const next = spanDeclared(spec);
  const live = clockPosition(clock, was.duration, was.origin, was.loop);
  // The run and its motion are the clock's, even for a clock that waits; only the place is the record's.
  const standIn = createTrialClock(
    { ...was, seekable },
    waiting && !seekable ? { ...live, ...placeOf(waiting) } : live,
  );
  const hold = waiting && seekable ? holdPosition(standIn, waiting) : null;
  standIn.declare(next);
  const at = playable(spec, clockPosition(standIn.clock, next.duration, next.origin, next.loop));
  const wanted = hold ? hold.pending() : standIn.clock.owed;
  if (!waiting || wanted === null) return { at, waits: null };

  const seeks = spec.seekable !== false;
  if (seekable && seeks) return { at, waits: waiting };
  if (!seekable && !seeks) return { at: { ...at, ...placeOf(waiting) }, waits: waiting };
  // One of them waits at its run's end for an `elapsed`, and only for one past it.
  if (wanted <= spanOf(standIn.clock)) return { at, waits: null };
  return {
    at: { ...at, ...placeOf({ elapsed: wanted }) },
    waits: { elapsed: wanted, rate: 0, shownOrigin: standIn.clock.origin },
  };
}
