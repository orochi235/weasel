import { useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import { activeNear, focusIsNowhere } from '../../focusNear';
import type { useEntryDraft } from './entryDraft';
import type { EntryId, EntryList, WriteEntries } from '../../entryIds';
import type { PendingFocus, useListFocus } from './listEntries';

/** Adding, removing, and rewriting a list's entries, and the add menu as Enter in an entry opens it. */
export function useListEdits<T>({ entries, write, draft, focus, canAdd, canRemove }: {
  entries: EntryList<T, PendingFocus>;
  write: WriteEntries<T, PendingFocus>;
  draft: ReturnType<typeof useEntryDraft<T>>;
  focus: ReturnType<typeof useListFocus>;
  canAdd: boolean;
  canRemove: boolean;
}) {
  const { ids } = entries;
  const list = draft.typed;

  const insert = (at: number, make: () => T): void => {
    if (!canAdd) return draft.settle();
    draft.write([...list.slice(0, at), make(), ...list.slice(at)], [...ids.slice(0, at), null, ...ids.slice(at)], focus.ask({ at, to: 'added' }));
  };
  const remove = (at: number): void => {
    if (!canRemove) return;
    draft.write(list.filter((_, i) => i !== at), ids.filter((_, i) => i !== at), focus.ask({ at: Math.max(0, at - 1), to: 'removed' }));
  };
  // A drawn control may call its setter long after the render that gave it, on a list that has changed since.
  const latest = useLatest({ entries, write });
  const edit = (id: EntryId, change: (rows: readonly T[], at: number) => T, preview?: (rows: readonly T[]) => void): void => {
    const { entries: now, write: report } = latest.current;
    const at = now.ids.indexOf(id);
    if (at < 0) return;
    const next = now.value.map((v, i) => i === at ? change(now.value, at) : v);
    if (preview) preview(next);
    else report(next, now.ids);
  };

  /** The entry Enter opened the add menu from; the menu's own button leaves none. */
  const from = useRef<EntryId | null>(null);
  const placeOf = (id: EntryId | null): number => (id === null ? -1 : ids.indexOf(id));
  const menu = {
    openAfter: (at: number): void => {
      draft.settle();
      if (!canAdd) return;
      from.current = ids[at]!;
      focus.add.current?.click();
    },
    add: (make: () => T): void => {
      const at = placeOf(from.current);
      from.current = null;
      insert(at < 0 ? list.length : at + 1, make);
    },
    closed: (): void => {
      const at = placeOf(from.current);
      from.current = null;
      const add = focus.add.current;
      // A press elsewhere that closed the menu keeps the focus it took.
      if (at >= 0 && add && (activeNear(add) === add || focusIsNowhere(add))) focus.inputs.current[at]?.focus();
    },
  };
  return { insert, remove, edit, menu };
}
