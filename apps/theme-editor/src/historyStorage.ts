import type { History, SerializedHistory } from '@weasel-js/history';
import { createKeyedEmitter } from '@weasel-js/registry';
import { onLeave, readLocal, writeLocal } from '@weasel-js/storage';
import { useEffect } from 'react';

/** A history saved with the state it ends on. */
export interface SavedLabHistory<T> {
  state: T;
  history: SerializedHistory;
}

/** Where `useLabHistory` keeps its history across a reload. */
export interface LabHistoryStore<T> {
  load(): SavedLabHistory<T> | null;
  save(saved: SavedLabHistory<T>): void;
  /** Each state a saved step holds, as the hook may use it. Without it a saved state is trusted as written. */
  read?(stored: unknown): T;
  /** Hear the saved history being cleared, to drop a save not yet made. Returns the stop. */
  onClear?(cancel: () => void): () => void;
}

/** What drops each key's pending saves, for `clearSavedHistory`. */
const pending = createKeyedEmitter<string>();

/** The most a saved history may take, in JSON characters: a theme definition runs to tens of
 *  kilobytes and every step holds two, so the steps farthest from now are cut to fit. */
const SAVED_CHARS = 1_000_000;
/** How long the history rests before it is saved: a slider drag changes it every tick. */
const SAVE_MS = 400;

function savedHistoryOf<T>(value: unknown): SavedLabHistory<T> | null {
  if (typeof value !== 'object' || value === null) return null;
  const saved = value as Partial<SavedLabHistory<T>>;
  const history = saved.history;
  if (!('state' in saved) || history?.version !== 1) return null;
  if (!Array.isArray(history.undoStack) || !Array.isArray(history.redoStack)) return null;
  return saved as SavedLabHistory<T>;
}

/** A history kept in `localStorage` under `key`. Without storage, nothing is kept. */
export function localHistoryStore<T>(key: string): LabHistoryStore<T> {
  return {
    load: () => savedHistoryOf<T>(readLocal(key)),
    save: (saved) => void writeLocal(key, saved),
    onClear: (cancel) => pending.subscribe(key, cancel),
  };
}

/** Forget the history saved under `key`, and the saves of it still to come. */
export function clearSavedHistory(key: string): void {
  pending.emit(key);
  writeLocal(key, undefined);
}

/** `saved` with the steps farthest from its present cut, oldest undo first, until it fits. */
export function fitted(saved: SerializedHistory, budget = SAVED_CHARS): SerializedHistory {
  let out = saved;
  let size = JSON.stringify(out).length;
  while (size > budget) {
    const [oldest, ...undoStack] = out.undoStack;
    const [farthest, ...redoStack] = out.redoStack;
    const cut = oldest ?? farthest;
    if (!cut) break;
    // The entry and, while its stack keeps others, the comma beside it: a lower bound, since the counters only grow.
    const left = oldest ? undoStack.length : redoStack.length;
    size -= JSON.stringify(cut).length + (left > 0 ? 1 : 0);
    out = oldest
      ? { ...out, undoStack, floor: oldest.id, droppedEntries: out.droppedEntries + 1 }
      : { ...out, redoStack, droppedEntries: out.droppedEntries + 1 };
    // The estimate leaves out the counters' growth, so a fit is only taken once measured.
    if (size <= budget) size = JSON.stringify(out).length;
  }
  return out;
}

/** Save `history` to `store` beside the state `holder` holds, a rest after each change and
 *  whenever the page goes away or turns hidden, or the caller unmounts. */
export function useSavedLabHistory<T>(
  history: History,
  holder: { readonly current: { value: T } },
  store: LabHistoryStore<T> | undefined,
): void {
  useEffect(() => {
    if (!store) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let dirty = false;
    const flush = (): void => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (!dirty) return;
      dirty = false;
      store.save({ state: holder.current.value, history: fitted(history.serialize()) });
    };
    const off = history.subscribe(() => {
      dirty = true;
      if (timer !== null) clearTimeout(timer);
      timer = setTimeout(flush, SAVE_MS);
    });
    const offClear = store.onClear?.(() => {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      dirty = false;
    });
    const stopLeave = onLeave(flush);
    return () => {
      off();
      offClear?.();
      stopLeave();
      flush();
    };
  }, [history, holder, store]);
}
