import type { History, HistoryRestoreReport, SerializedHistory } from '@weasel-js/history';
import { maxOf } from '@weasel-js/geom';
import { latestStamp } from '../state/savedUndo';
import { editStamp, seedEditStamp } from './editStamp';

/** A history, or a journal, which keeps no branches: its `entries()` are all it holds. */
type Stamped = Pick<History, 'observe' | 'entries' | 'heldEntryIds'>;

/** The ids of every entry `history` can still step to, by `switchBranch` too. */
function heldIds(history: Omit<Stamped, 'observe'>): ReadonlySet<number> {
  const held = history.heldEntryIds?.();
  if (held) return held;
  const { undo, redo } = history.entries();
  return new Set([...undo, ...redo].map((e) => e.id));
}

/**
 * Stamps each entry `history` records or merges into with `editStamp`, by id, into `stamps`, so its steps
 * order against the trial's marks to the fraction of a millisecond where the history's own timestamps are
 * whole ones. Returns the stop.
 */
export function stampEdits(history: Stamped, stamps: Map<number, number>): () => void {
  // Past this many stamps, those of entries the history let go of (dropped redo, its limit) are dropped too.
  let bound = 2 * stamps.size + 16;
  return history.observe((step) => {
    if (step.kind !== 'push' && step.kind !== 'coalesce') return;
    for (const entry of step.entries) stamps.set(entry.id, editStamp());
    if (stamps.size <= bound) return;
    const held = heldIds(history);
    for (const id of stamps.keys()) if (!held.has(id)) stamps.delete(id);
    bound = 2 * stamps.size + 16;
  });
}

/** The id of the entry the step `side` would take, which names that step apart from when it was recorded. */
export function entryIdOf(
  history: Pick<History, 'entries'>,
  side: 'undo' | 'redo',
): number | undefined {
  const { undo, redo } = history.entries();
  return (side === 'undo' ? undo[undo.length - 1] : redo[0])?.id;
}

/** When the step `side` would take was recorded: its stamp from `stamps`, else the history's own timestamp. */
export function stampOf(
  history: Pick<History, 'entries'>,
  stamps: ReadonlyMap<number, number>,
  side: 'undo' | 'redo',
): number | undefined {
  const { undo, redo } = history.entries();
  const entry = side === 'undo' ? undo[undo.length - 1] : redo[0];
  return entry && (stamps.get(entry.id) ?? entry.timestamp);
}

function replaceStamps(
  stamps: Map<number, number>,
  next: readonly (readonly [number, number])[],
): void {
  stamps.clear();
  for (const [id, stamp] of next) stamps.set(id, stamp);
}

/** Run `restore`, a history's restore from `history`, with the stamps saved beside it already in `stamps` and later
 *  ones handed out from now on, so a subscriber its restore notifies reads the restored ones. A restore that throws
 *  or reports `restored: false` leaves both as they were. */
export function restoringStamps(
  stamps: Map<number, number>,
  saved: readonly [number, number][] | undefined,
  history: SerializedHistory,
  restore: () => HistoryRestoreReport,
): void {
  const was = [...stamps];
  replaceStamps(stamps, saved ?? []);
  const unseed = seedEditStamp(Math.max(maxOf(stamps.values()), latestStamp(history)));
  let restored = false;
  try {
    ({ restored } = restore());
  } finally {
    if (!restored) {
      replaceStamps(stamps, was);
      unseed();
    }
  }
}
