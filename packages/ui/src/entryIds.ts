import { useState } from 'react';
import { deepEqual } from '@weasel-js/registry';

/** Tells an entry apart for as long as it is in the list, wherever it moves. The public value has none. */
export type EntryId = number;

/** An edit reported to the owner and not yet seen in its value. An entry the edit adds has a `null` id until then. */
interface Write<T, F> {
  value: readonly T[];
  ids: readonly (EntryId | null)[];
  focus: F | null;
}

/** The owner's list and which entry each position holds. `F` is what an edit asks of focus once it lands. */
export interface EntryList<T, F = never> {
  value: readonly T[];
  ids: readonly EntryId[];
  /** Entries the owner's last change left known by their position alone, their content no proof they are the same. */
  byPlace: ReadonlySet<EntryId>;
  /** The focus asked for by the edit this value landed, if it did. */
  focus: F | null;
}

interface Kept<T, F> extends EntryList<T, F> {
  nextId: EntryId;
  write: Write<T, F> | null;
}

/** Reports `value` to the owner, with the id of the entry at each position. */
export type WriteEntries<T, F = never> = (value: T[], ids: readonly (EntryId | null)[], focus?: F) => void;

/**
 * An id for each entry of `value`, carried through the editor's own edits as `write` maps them and through the owner's
 * changes by what the entries hold. A list editor keyed by these follows an entry wherever the owner moves it.
 */
export function useEntryIds<T, F = never>(
  value: readonly T[],
  onChange: (next: T[]) => void,
): { entries: EntryList<T, F>; write: WriteEntries<T, F> } {
  const [kept, setKept] = useState<Kept<T, F>>(() => withIds<T, F>({ value: [], ids: [], byPlace: NONE, focus: null, nextId: 0, write: null }, value, value.map(() => null)));
  let entries = kept;
  if (kept.value !== value) {
    entries = landed(kept, value) ?? changed(kept, value);
    setKept(entries);
  }
  const write: WriteEntries<T, F> = (next, ids, focus) => {
    // Before the report, which an owner may commit on the spot.
    setKept((k) => ({ ...k, write: { value: next, ids, focus: focus ?? null } }));
    onChange(next);
  };
  return { entries, write };
}

const NONE: ReadonlySet<EntryId> = new Set();

/** `kept` on `value`, a position with no id given a new one. */
function withIds<T, F>(kept: Kept<T, F>, value: readonly T[], ids: readonly (EntryId | null)[]): Kept<T, F> {
  let { nextId } = kept;
  return { ...kept, value, ids: ids.map((id) => id ?? nextId++), byPlace: NONE, focus: null, nextId };
}

/** The last edit coming back as `value`, by content since an owner may hand back a copy; `null` when it is not that. */
function landed<T, F>(kept: Kept<T, F>, value: readonly T[]): Kept<T, F> | null {
  const { write } = kept;
  if (write === null || !deepEqual(value, write.value)) return null;
  return { ...withIds(kept, value, write.ids), focus: write.focus, write: null };
}

/**
 * The owner's own change. An entry is the same one where as many alike stand in both lists, taken in order; with more
 * or fewer than before, nothing says which came or went. What is left unmatched at the same place of a list as long
 * as it was counts as rewritten there.
 */
function changed<T, F>(kept: Kept<T, F>, value: readonly T[]): Kept<T, F> {
  const before = placesOf(kept.value);
  const after = placesOf(value);
  const ids = value.map((entry, i): EntryId | null => {
    const from = before(entry);
    const to = after(entry);
    return from.length === to.length ? kept.ids[from[to.indexOf(i)]!]! : null;
  });
  const matched = new Set(ids);
  const byPlace = new Set<EntryId>();
  if (value.length === kept.value.length) {
    kept.ids.forEach((id, i) => {
      if (ids[i] !== null || matched.has(id)) return;
      ids[i] = id;
      byPlace.add(id);
    });
  }
  return { ...withIds(kept, value, ids), byPlace };
}

/** Looks up the positions in `list` of the entries alike by content. */
function placesOf<T>(list: readonly T[]): (entry: T) => readonly number[] {
  const known = new Map<T, number[]>();
  const find = (entry: T): number[] | undefined => {
    const at = known.get(entry);
    if (at !== undefined || typeof entry !== 'object' || entry === null) return at;
    for (const [other, places] of known) if (deepEqual(other, entry)) return places;
    return undefined;
  };
  list.forEach((entry, i) => {
    const at = find(entry);
    if (at) at.push(i);
    else known.set(entry, [i]);
  });
  return (entry) => find(entry) ?? [];
}
