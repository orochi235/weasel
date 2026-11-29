import type { Clock, ClockHandle } from '@weasel-js/clock';
import { spanOf } from './trialClock';

/** Whether `handle`'s clock reaches a time by running there rather than seeking: not seekable, with a `step`. */
export const runs = (handle: ClockHandle): handle is ClockHandle & { step: number } =>
  !handle.clock.seekable && handle.step !== undefined && handle.step > 0;

/** Play `clock` forward to `at`, `step` ms a frame, as frames nothing showed. A time past the run's end runs to the
 *  end; one an endless run never reaches throws, as a seek there does. */
export function runTo(clock: Clock, target: number, step: number): void {
  const at = Math.min(target, spanOf(clock));
  if (!Number.isFinite(at))
    throw new RangeError(`a clock runs to a time in its run, not ${target}`);
  let now = 0;
  clock.rebase();
  clock.rate = 1;
  clock.sync(now);
  // The count bounds a sum of steps that rounding leaves a hair short of `at`.
  for (let left = Math.ceil((at - clock.elapsed) / step) + 1; left > 0; left--) {
    if (clock.rate === 0 || clock.elapsed >= at) break;
    now += Math.min(step, at - clock.elapsed);
    clock.sync(now);
  }
  clock.rate = 0;
  clock.rebase();
}
