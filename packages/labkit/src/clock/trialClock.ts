import {
  type Clock,
  type ClockHandle,
  type ClockPosition,
  type ClockSpec,
  createClock,
  declaredSpeed,
  holdPosition,
  type PlayheadHold,
  positionOn,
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
/** A trial's clock, opened from its declaration. A patch on its mix that steps goes through each frame a subject was not
 *  read in, unless the declaration says otherwise, so what a subject shows does not depend on when it was first read. */
export const createTrialClock = (spec: ClockSpec, at?: ClockPosition): ClockHandle =>
  createClock({ ...spec, catchUp: spec.catchUp ?? 'frames' }, at);

/** What a declaration sets that a clock takes up in place, through `declare`: `rate` as the one `reset` opens at. */
export const declaredShape = (s: ClockSpec): string =>
  `${s.duration}|${s.origin ?? 0}|${s.loop ?? false}|${declaredSpeed(s)}|${s.rate ?? 0}`;

/** What a declaration sets that only a clock opened from it has; a change to any of it is a new clock. A `mix`
 *  counts by whether there is one, as one written inline is a new function each render. */
export const openingShape = (s: ClockSpec): string =>
  `${s.seekable ?? true}|${s.step}|${s.start ?? 0}|${String(s.speeds ?? '')}|${s.keep}|${s.keepEvery}|${s.catchUp}|${s.mix !== undefined}`;

/** A trial's clock, reopened at a stored position. */
export interface ReopenedClock {
  handle: ClockHandle;
  /** The stored position, when the clock took it but its span does not reach it yet. */
  reopenAt: ClockPosition | null;
  /** The clock opened where its declaration opens: there was no position, or the declaration refused it. */
  fresh: boolean;
  /** The clock stands where the position says, counted in another duration or origin than the position is. */
  moved: boolean;
}

/** A trial's clock reopened at `at`, a stored position, in the pass and at the shown time it stood at (`positionOn`),
 *  or opened fresh where the declaration refuses it: a stored backward rate on a clock now declared not seekable, or a
 *  record edited by hand. */
export function reopenTrialClock(spec: ClockSpec, at: ClockPosition | undefined): ReopenedClock {
  if (!at) return { handle: createTrialClock(spec), reopenAt: null, fresh: true, moved: false };
  try {
    const placed = positionOn(spec, at);
    return {
      handle: createTrialClock(spec, placed.at),
      // With the origin it is shown at where it names none, which a later declaration may move.
      reopenAt: placed.reached
        ? null
        : { ...at, shownOrigin: at.shownOrigin ?? at.origin ?? spec.origin ?? 0 },
      fresh: false,
      moved: placed.reached && placed.moved,
    };
  } catch (error) {
    const fresh = createTrialClock(spec);
    if (isDev())
      console.warn(
        `[labkit] a stored clock position its declaration refuses opens fresh: ${error}`,
      );
    return { handle: fresh, reopenAt: null, fresh: true, moved: false };
  }
}

/** Holds `handle` at `at`, a stored position its span does not reach yet, until the span grows to reach it or the
 *  clock is worked some other way, when nothing is pending any longer. A span that changes after that moves the clock as
 *  it would any other. */
export function restorePosition(handle: ClockHandle, at: ClockPosition): PlayheadHold {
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
  if (hold.pending() === null) {
    // The span reached it since the clock opened.
    release();
  } else
    stop = handle.clock.subscribe(() => {
      if (!done && hold.pending() === null) release();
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
