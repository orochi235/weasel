import { ownsMenuNudge } from '../../ownsMenuNudge';
import { useEffect, useMemo, useRef, type KeyboardEvent } from 'react';
import { imeKey, moveItems, movedIndex, nudgeGap, nudgeOf } from '@weasel-js/ui-input';
import { activeNear, focusIsNowhere } from '../../focusNear';
import { useReorderDragList, type ReorderDragHandlers, type ReorderItem } from '../../useReorderDragList';
import type { EntryId, WriteEntries } from '../../entryIds';
import { useEditTarget } from '../../editTarget';

/** Where focus goes once the list has committed an edit: an `added` entry, one `moved` from inside its field, one's
 *  `handle`, or beside a `removed` one. */
export type FocusRequest = { at: number; to: 'added' | 'moved' | 'handle' | 'removed' };

type FocusRefs = {
  inputs: readonly (HTMLInputElement | null)[];
  handles: readonly (HTMLButtonElement | null)[];
  removes: readonly (HTMLButtonElement | null)[];
  add: HTMLButtonElement | null;
};

/** The first of `els` that can take focus. */
function usable(...els: (HTMLInputElement | HTMLButtonElement | null | undefined)[]): HTMLElement | null {
  return els.find((el) => el && !el.disabled) ?? null;
}

/** Where a request sends focus, or `null` to leave it where it is. */
function targetOf({ at, to }: FocusRequest, { inputs, handles, removes, add }: FocusRefs): HTMLElement | null {
  if (to === 'handle') return usable(handles[at]);
  const input = usable(inputs[at]);
  if (input) return input;
  if (to === 'moved') return usable(handles[at]);
  // An entry drawn by `renderEntry` has no field; focus stays on the add control unless adding just disabled it.
  if (to === 'added') return add?.disabled ? usable(handles[at], removes[at]) : null;
  return usable(removes[at], add, handles[at]);
}

/** Whether focus went somewhere of its own since `held` had it. Once `held` is gone, focus on the `add` control is
 *  what choosing from its menu left there. */
function focusMoved(held: Element | null, add: HTMLElement): boolean {
  const now = activeNear(add);
  return now !== held && !focusIsNowhere(add) && (held?.isConnected === true || now !== add);
}

/** A request waiting for the list to commit the edit that made it, and what had focus then. */
export type PendingFocus = FocusRequest & { held: Element | null };

/**
 * Refs for each entry's focusable parts, and `ask`, whose request goes with the edit it is for. `landed` is the
 * request of the edit just rendered, since a host may commit it later or not at all. Focus moved meanwhile stays
 * where it went.
 */
export function useListFocus(landed: PendingFocus | null) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const handles = useRef<(HTMLButtonElement | null)[]>([]);
  const removes = useRef<(HTMLButtonElement | null)[]>([]);
  const add = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (landed === null) return;
    const refs = { inputs: inputs.current, handles: handles.current, removes: removes.current, add: add.current };
    if (refs.add && !focusMoved(landed.held, refs.add)) targetOf(landed, refs)?.focus();
  }, [landed]);

  const ask = (r: FocusRequest): PendingFocus => ({ ...r, held: activeNear(add.current) });
  return { inputs, handles, removes, add, ask };
}

/**
 * How a list's entries move: `drag` for each entry's handle, and `move` for Alt+Up / Alt+Down anywhere in an
 * entry. Focus follows the entry, into its text field when it was there, and onto its handle otherwise.
 */
export function useEntryMoves<T>(
  value: readonly T[],
  ids: readonly EntryId[],
  write: WriteEntries<T, PendingFocus>,
  focus: ReturnType<typeof useListFocus>,
  enabled: boolean,
) {
  const items = useMemo((): ReorderItem[] => value.map((_, i) => ({ id: String(i), label: '' })), [value]);
  // These ids are positions, so a drop onto a list that changed since the press would move another entry.
  const pressed = useRef<readonly T[] | null>(null);
  useEditTarget(() => { pressed.current = null; });
  const drag = useReorderDragList({
    items,
    selectedIds: [],
    onReorder: ([id], target) => {
      const began = pressed.current;
      pressed.current = null;
      if (!enabled || began === null || !sameEntries(began, value)) return;
      const from = Number(id);
      write(moveItems(value, [from], target), moveItems(ids, [from], target), focus.ask({ at: movedIndex([from], target, value.length), to: 'handle' }));
    },
  });
  const rowProps: ReorderDragHandlers['rowProps'] = (id, index) => ({
    onPointerDown: (e) => {
      pressed.current = value;
      drag.rowProps(id, index).onPointerDown(e);
    },
  });
  const move = (e: KeyboardEvent, at: number): void => {
    const by = nudgeOf(e);
    if (!enabled || by === null || e.defaultPrevented || imeKey(e.nativeEvent) || ownsMenuNudge(e.nativeEvent, by)) return;
    e.preventDefault();
    const gap = nudgeGap([at], by, value.length);
    if (gap === null) return;
    write(moveItems(value, [at], gap), moveItems(ids, [at], gap), focus.ask({ at: at + by, to: e.target === focus.inputs.current[at] ? 'moved' : 'handle' }));
  };
  return { drag: { ...drag, rowProps }, move };
}

function sameEntries<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}
