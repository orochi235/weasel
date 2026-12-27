import type { PlayheadHold } from '@weasel-js/clock';
import { onLeave } from '@weasel-js/storage';
import { type ClockPosition, restorePosition, type TrialClockHandle } from './trialClock';

/** What {@link recordPlayhead} keeps a clock's place with. */
export interface PlayheadRecord {
  /** The stored position the clock's run did not reach as it opened. */
  reopenAt: ClockPosition | null;
  /** The record does not say where the clock opened. */
  unrecorded: boolean;
  /** Writes where the clock stands. */
  write(): void;
  /** Whether the record is still this clock's to write as the recording stops. Default yes. */
  owns?(): boolean;
}

/** What each clock waits for its stored position with, while it is recorded. */
const restores = new WeakMap<TrialClockHandle, PlayheadHold>();

/** Whether `handle`'s clock stands short of a stored position its record still holds. */
export function awaitsPosition(handle: TrialClockHandle): boolean {
  return restores.get(handle)?.pending() != null;
}

/** Has `handle`'s clock wait no longer for a stored position. */
export function forgetPosition(handle: TrialClockHandle): void {
  restores.get(handle)?.release();
}

/**
 * Keeps a record of where `handle`'s clock stands: written each time the clock notifies and, since a moving clock
 * notifies only when its run changes, again as the page goes and as the recording stops. The record keeps a position
 * the clock waits for until it comes back to it or is moved elsewhere. Returns the stop.
 */
export function recordPlayhead(
  handle: TrialClockHandle,
  { reopenAt, unrecorded, write, owns = () => true }: PlayheadRecord,
): () => void {
  const { clock } = handle;
  // A hold that comes to its position moves the clock from within a notification, and that move notifies as well: the
  // write it makes there stands for both. Subscribed ahead of the hold, so it hears each of them first.
  let unwritten = false;
  const stopHeard = clock.subscribe(() => {
    unwritten = true;
  });
  const restore = reopenAt ? restorePosition(handle, reopenAt) : null;
  if (restore) restores.set(handle, restore);
  const changed = () => {
    if (restore?.pending() != null) return;
    unwritten = false;
    write();
  };
  const moving = () => {
    if (clock.rate !== 0 || clock.ramping) changed();
  };
  // The span may have reached a stored position since the clock opened.
  if (unrecorded || restore) changed();
  // Captured, so it lands ahead of the storage's own flush.
  const stopLeave = onLeave(moving, { capture: true });
  const stop = clock.subscribe(() => {
    if (unwritten) changed();
  });
  return () => {
    stopLeave();
    stopHeard();
    stop();
    if (owns()) moving();
    if (restore && restores.get(handle) === restore) restores.delete(handle);
    restore?.release();
  };
}
