import type { ClockHandle } from '@weasel-js/clock';
import { resumeRateOf } from './transportHold';

/** A clock that reaches a time by running there rather than seeking. */
export type SteppedClock = ClockHandle & { readonly step: number };

/** Whether `handle`'s clock reaches a time by running there rather than seeking: not seekable, with a `step`. */
export const runs = (handle: ClockHandle): handle is SteppedClock =>
  !handle.clock.seekable && handle.step !== undefined && handle.step > 0;

/** Play `handle`'s clock forward to `at`, its `step` a frame, as frames nothing showed, and leave it paused there on
 *  `line`'s side of a pass's line. It runs at the speed its transports resume at, so they keep that speed. */
export function runTo(handle: SteppedClock, at: number, line: 'start' | 'end' = 'start'): void {
  handle.runTo(at, { speed: Math.abs(resumeRateOf(handle.clock)), line });
}
