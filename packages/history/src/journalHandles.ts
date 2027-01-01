import type { Journal } from './journal';

/** Each journal handle that stands in for another → the one it stands in for: a scene's over the history's own, an
 *  editing session's over its scene's. */
const STANDS_FOR = new WeakMap<Journal, Journal>();

/** Note that `handle` stands in for `journal`, and answer `handle`. Not part of the public API. */
export function _standingForInternal(handle: Journal, journal: Journal): Journal {
  STANDS_FOR.set(handle, journal);
  return handle;
}

/** The history's own journal under `handle`, which it knows journals by. Not part of the public API. */
export function _ownJournalInternal(handle: Journal): Journal {
  let at = handle;
  for (let next = STANDS_FOR.get(at); next !== undefined; next = STANDS_FOR.get(at)) at = next;
  return at;
}

const OPENED_AT = new WeakMap<Journal, number>();
let journalSequence = 0;

export function registerOpenJournal(journal: Journal): void {
  OPENED_AT.set(journal, ++journalSequence);
}

export function unregisterOpenJournal(journal: Journal): void {
  OPENED_AT.delete(journal);
}

/** A marker for journals opened during a caller's operation. */
export function _journalMarkerInternal(): number {
  return journalSequence;
}

/** Whether this journal is still open and was opened after the marker. */
export function _journalOpenedSinceInternal(journal: Journal, marker: number): boolean {
  return (OPENED_AT.get(_ownJournalInternal(journal)) ?? 0) > marker;
}
