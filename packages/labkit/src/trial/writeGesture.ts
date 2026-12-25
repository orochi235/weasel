import type { TrialEdit } from './trialEdit';

/** A config write within this long of the last one to the same path belongs
 *  to the same gesture — a control with no drafts writes on every move. */
export const GESTURE_MS = 500;

/** The `path` of a gesture over the trial's state, which no config path can equal. */
export const STATE_PATH = Symbol('labkit:state');

/** What a gesture writes: a config path, or the trial's state. */
export type GesturePath = string | typeof STATE_PATH;

/** The gesture a trial's last config write, or draft of its state, began or continued. `start` is the record as the gesture found it, where
 *  its step is the trial's own snapshot, which a gesture ending where it started can take back. `open` while drafts
 *  run, which no pause ends. `version` stamps the trial's histories and marks as its write left them. */
export interface WriteGesture {
  path: GesturePath;
  at: number;
  version: string;
  start: TrialEdit | null;
  /** The trial history's version just after the gesture's first write recorded the step `start` belongs to,
   *  which is that step's only while the history stays at it. */
  entry: number | null;
  open: boolean;
  /** The key its writes' steps coalesce under on the instrument's own history. */
  key: string;
}

/** `last` after a write that found `before`: a settled write ends the run of drafts it continued. One that began a
 *  gesture of its own, because something was recorded since the drafts, leaves that gesture open to the next write. */
export function settledGesture(
  last: WriteGesture | null,
  before: WriteGesture | null,
  draft: boolean,
): WriteGesture | null {
  return !draft && before?.open && last?.key === before.key ? null : last;
}
