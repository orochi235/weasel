import type { History, SerializedHistory } from '@weasel-js/core';
import { maxOf } from '@weasel-js/geom';
import { latestStamp } from '../state/savedUndo';
import { editStamp, seedEditStamp } from './editStamp';

/** A history, or a journal, which keeps no branches to serialize. */
type Stamped = Pick<History, 'observe' | 'entries'> & Partial<Pick<History, 'serialize'>>;

/** The ids of every entry `history` still holds: its stacks', and those of the branches a branching history kept,
 *  which `switchBranch` can make the redo stack again. */
function heldIds(history: Omit<Stamped, 'observe'>): Set<number> {
  const { undo, redo } = history.entries();
  const held = new Set([...undo, ...redo].map((e) => e.id));
  for (const branch of history.serialize?.().branches ?? [])
    for (const e of branch.entries) held.add(e.id);
  return held;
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

/** Put back the stamps saved beside `saved`, and hand out later ones from now on. */
export function restoreStamps(
  stamps: Map<number, number>,
  saved: readonly [number, number][] | undefined,
  history: SerializedHistory,
): void {
  stamps.clear();
  for (const [id, stamp] of saved ?? []) stamps.set(id, stamp);
  seedEditStamp(Math.max(maxOf(stamps.values()), latestStamp(history)));
}

/** Run `restore`, a history's restore from `history`, with the stamps saved beside it already in `stamps`, so a
 *  subscriber its restore notifies reads the restored ones. A restore that throws leaves `stamps` as they were. */
export function restoringStamps(
  stamps: Map<number, number>,
  saved: readonly [number, number][] | undefined,
  history: SerializedHistory,
  restore: () => void,
): void {
  const was = [...stamps];
  restoreStamps(stamps, saved, history);
  try {
    restore();
  } catch (error) {
    stamps.clear();
    for (const [id, stamp] of was) stamps.set(id, stamp);
    throw error;
  }
}
