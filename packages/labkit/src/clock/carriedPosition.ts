import type { TrialClock } from './trialClock';
import { type ClockCapability, type ClockPosition, clockPosition, spanOf } from './trialClock';

/** The span a declaration gives, resolved. */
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

/** `at`, brought back inside the run it opens on from `spec`, as `declare` brings a clock it keeps: a run of fewer
 *  passes keeps the time into the pass, in its last one. */
function withinRun(spec: ClockCapability, at: ClockPosition): ClockPosition {
  const declared = spanDeclared(spec);
  const run = {
    duration: at.duration === null ? Number.POSITIVE_INFINITY : (at.duration ?? declared.duration),
    loop: at.loop ?? declared.loop,
  };
  if (spec.seekable === false) return { ...at, elapsed: Math.min(at.elapsed, spanOf(run)) };
  const last = Math.ceil(spanOf({ duration: 1, loop: run.loop })) - 1;
  const { pass, measured } = at;
  if (pass === undefined || measured == null || pass <= last || !Number.isFinite(run.duration))
    return at;
  return { ...at, pass: last, elapsed: at.elapsed - (pass - last) * measured };
}

/**
 * Where `clock`, last declared `from`, stands, for `reopenTrialClock` to open another in its place from `spec`: the
 * place `clock.declare(spec)` would keep. A duration or loop set on it since goes along where `spec` keeps the one
 * `from` declared. `waiting` is the stored position it still waits for, which goes along instead of where it stands
 * meanwhile, unclamped.
 */
export function carriedPosition(
  clock: TrialClock,
  from: ClockCapability,
  spec: ClockCapability,
  waiting: ClockPosition | null,
): ClockPosition {
  const live = clockPosition(clock, from.duration, from.origin, from.loop);
  // The run's own fields come from the clock, and the place from what it waits for.
  const { duration: _d, origin: _o, loop: _l, ...place } = waiting ?? live;
  const measured = waiting?.measured === undefined ? waiting?.duration : waiting.measured;
  const was = spanDeclared(from);
  const next = spanDeclared(spec);
  const at: ClockPosition = {
    ...place,
    ...(waiting
      ? {
          rate: live.rate,
          ...(measured === undefined ? {} : { measured }),
          shownOrigin: waiting.shownOrigin ?? waiting.origin ?? clock.origin,
        }
      : {}),
    ...(live.duration !== undefined && was.duration === next.duration
      ? { duration: live.duration }
      : {}),
    ...(live.origin !== undefined && was.origin === next.origin ? { origin: live.origin } : {}),
    ...(live.loop !== undefined && was.loop === next.loop ? { loop: live.loop } : {}),
  };
  return playable(spec, waiting ? at : withinRun(spec, at));
}
