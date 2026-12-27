import {
  type Clock,
  type ClockHandle,
  type ClockPosition,
  type ClockSpec,
  createClock,
  declaredSpeed,
  holdPosition,
  type PlayheadHold,
} from '@weasel-js/clock';
import { isDev } from '@weasel-js/react';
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

/** What a declaration sets that a clock takes up in place, through `declare`: `rate` as the one `reset` opens at. */
export const declaredShape = (s: ClockSpec): string =>
  `${s.duration}|${s.origin ?? 0}|${s.loop ?? false}|${declaredSpeed(s)}|${s.rate ?? 0}`;

/** What a declaration sets that only a clock opened from it has; a change to any of it is a new clock. A `mix`
 *  counts by whether there is one, as one written inline is a new function each render. */
export const openingShape = (s: ClockSpec): string =>
  `${s.seekable ?? true}|${s.step}|${s.start ?? 0}|${String(s.speeds ?? '')}|${s.keep}|${s.keepEvery}|${s.mix !== undefined}`;

/** A trial's clock reopened at `at`, a stored position, or opened fresh where the declaration refuses it: a stored
 *  backward rate on a clock now declared not seekable, or a record edited by hand. `reopenAt` is `at` when the clock
 *  took it but its span does not reach it yet, else null; `fresh`, that it opened where the declaration opens. */
export function reopenTrialClock(
  spec: ClockSpec,
  at: ClockPosition | undefined,
): { handle: ClockHandle; reopenAt: ClockPosition | null; fresh: boolean } {
  if (!at) return { handle: createClock(spec), reopenAt: null, fresh: true };
  try {
    const handle = createClock(spec, at);
    return { handle, reopenAt: handle.clock.elapsed !== at.elapsed ? at : null, fresh: false };
  } catch (error) {
    const fresh = createClock(spec);
    if (isDev())
      console.warn(
        `[labkit] a stored clock position its declaration refuses opens fresh: ${error}`,
      );
    return { handle: fresh, reopenAt: null, fresh: true };
  }
}

/** Holds `handle` at `at`, a stored position its span does not reach yet, until the span grows to reach it or the
 *  clock is worked some other way; `ended` hears either. A span that changes after that moves the clock as it would
 *  any other. */
export function restorePosition(
  handle: ClockHandle,
  at: ClockPosition,
  ended: () => void,
): PlayheadHold {
  // A clock that is not seekable is never held; it keeps the time it was opened at itself.
  const { clock } = handle;
  const hold = clock.seekable
    ? holdPosition(handle, at)
    : { pending: () => clock.owed, release: () => {} };
  let done = false;
  let stop = (): void => {};
  const release = (): void => {
    done = true;
    stop();
    hold.release();
  };
  if (hold.pending() === null) release();
  else
    stop = handle.clock.subscribe(() => {
      if (done || hold.pending() !== null) return;
      release();
      ended();
    });
  return { pending: () => (done ? null : hold.pending()), release };
}

/** How long `clock`'s whole run lasts, every pass of it; a run makes at least one pass. */
export const spanOf = (clock: Pick<TrialClock, 'duration' | 'loop'>): number =>
  clock.duration *
  (clock.loop === true
    ? Number.POSITIVE_INFINITY
    : clock.loop === false
      ? 1
      : Math.max(1, clock.loop));

/** The clock `instrument` declares for trial `trialId` at `config`: null for none, and for one
 *  playing on the lab's clock. */
export function declaredClock(
  instrument: Instrument,
  config: unknown,
  trialId: string,
): ClockCapability | null {
  const raw = instrument.clock;
  if (raw === undefined || raw === 'lab') return null;
  return typeof raw === 'function' ? raw(config, { trialId }) : raw;
}
