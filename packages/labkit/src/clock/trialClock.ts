import { type Clock, type ClockHandle, type ClockSpec, createClock } from '@weasel-js/clock';
import type { Instrument } from '../instrument/types';

export { type ClockedMix, type ClockPosition, clockPosition } from '@weasel-js/clock';

/** What an instrument declares to get a clock; see `ClockSpec`. */
export type ClockCapability = ClockSpec;
/** A trial's time; see `Clock`. */
export type TrialClock = Clock;
/** A trial's clock and what labkit does with it; see `ClockHandle`. */
export type TrialClockHandle = ClockHandle;
/** A trial's clock, opened from its declaration. */
export const createTrialClock = createClock;

/** How long `clock`'s whole run lasts, every pass of it; a run makes at least one pass. */
export const spanOf = (clock: Pick<TrialClock, 'duration' | 'loop'>): number =>
  clock.duration *
  (clock.loop === true
    ? Number.POSITIVE_INFINITY
    : clock.loop === false
      ? 1
      : Math.max(1, clock.loop));

/** The clock `instrument` declares for `config`: null for none, and for one
 *  playing on the lab's clock. */
export function declaredClock(instrument: Instrument, config: unknown): ClockCapability | null {
  const raw = instrument.clock;
  if (raw === undefined || raw === 'lab') return null;
  return typeof raw === 'function' ? raw(config) : raw;
}
