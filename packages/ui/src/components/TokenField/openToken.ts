import { useState } from 'react';
import type { EntryId, EntryList } from '../../entryIds';

/**
 * Which token's editor is open, held by the token's entry id so it follows the token wherever the host moves it.
 * It closes when the token is gone, and when the host's change leaves it known only by its place while another
 * entry is too, since a list rewritten wholesale does not say which token is which. `editable` says whether the
 * token at an index may have an editor now: an open editor it no longer allows closes and stays closed.
 */
export function useOpenToken<T>(entries: EntryList<T>, editable: (at: number) => boolean) {
  const [editing, setEditing] = useState<EntryId | null>(null);
  const [seen, setSeen] = useState(entries.value);
  let current = editing;
  if (seen !== entries.value) {
    setSeen(entries.value);
    if (current !== null && entries.byPlace.has(current) && entries.byPlace.size > 1) current = null;
  }
  const at = current === null ? -1 : entries.ids.indexOf(current);
  const open = at >= 0 && editable(at) ? at : null;
  if (editing !== null && open === null) setEditing(null);
  return {
    /** The open token's index in this render, or `null`. */
    open,
    /** The open token's entry id, or `null`. */
    id: open === null ? null : current,
    edit: (index: number): void => { if (editable(index)) setEditing(entries.ids[index] ?? null); },
    close: (): void => setEditing(null),
  };
}
