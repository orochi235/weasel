import { createHistory, createSwapOp, type History, type SwapArgs } from '@weasel-js/history';
import { deepEqual } from '@weasel-js/registry';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { type LabHistoryStore, type SavedLabHistory, useSavedLabHistory } from './historyStorage';

/** The adapter the ops mutate: one slot holding the whole editor state. */
interface Holder<T> {
  value: T;
}

/** The name a step goes by in a saved history. */
const SWAP_OP = 'theme-editor:swap';

/** A whole-state step: the editor's state is small enough to replace wholesale, so every control gets undo
 *  without an op per field. `coalesceKey` merges a drag's ticks into one step. */
function stateSwap<T>(holder: Holder<T>, { before, after }: SwapArgs<T>, label: string, coalesceKey?: string) {
  return createSwapOp({ name: SWAP_OP, label, before, after, coalesceKey, emit: (value) => { holder.value = value; } });
}

const sameJson = (a: unknown, b: unknown) => deepEqual(a, b, { undefinedAsAbsent: true });

/** How many undo steps take `saved` back to `state`; null when none does. */
function stepsBackTo<T>(saved: SavedLabHistory<T>, state: T, read: (stored: unknown) => T): number | null {
  if (sameJson(read(saved.state), state)) return 0;
  const stack = saved.history.undoStack;
  for (let n = 1; n <= stack.length; n += 1) {
    // A coalesced step's forwardOps hold only its last tick; the state before it is in baseOps, which undo returns to.
    const first = stack[stack.length - n]!.baseOps[0];
    if (first?.name === SWAP_OP && sameJson(read((first.args as SwapArgs<T>).before), state)) return n;
  }
  return null;
}

/** How many steps a history keeps, on every page. */
export const HISTORY_LIMIT = 200;

export interface LabHistory<T> {
  /** What to draw: a preview in flight, else {@link committed}. */
  state: T;
  /** The state the history holds, which is what to persist: never a preview. */
  committed: T;
  /** Replace the state. `key` groups a drag into one undo entry. Drops a preview. */
  update: (next: T, key: string, label?: string) => void;
  /** Draw `next` without entering history, as a color pick in flight does, until a commit, a cancel, an undo or redo,
   *  or any other write drops it. Nothing saves it. */
  preview: (next: T) => void;
  /** Drop the preview, so the committed state is drawn again, untouched. */
  cancelPreview: () => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  history: History;
}

/**
 * Undo/redo over a single state object, on the kit's history engine rather
 * than a local stack — same coalescing, same semantics as everywhere else.
 * Given a `store`, the history is saved as it changes and restored at mount,
 * when it passes through the state the hook opens with.
 */
export function useLabHistory<T>(initial: T, store?: LabHistoryStore<T>): LabHistory<T> {
  const holder = useRef<Holder<T>>({ value: initial });
  const kept = useRef(store);
  const history = useMemo(() => {
    const read = kept.current?.read?.bind(kept.current) ?? ((stored: unknown) => stored as T);
    const created = createHistory(holder.current, {
      // Long enough that a drag reads as one gesture, short enough that two
      // deliberate edits stay separate.
      coalesceWindowMs: 500,
      historyLimit: HISTORY_LIMIT,
      rebuildOp: (name, args, { entry }) => {
        if (name !== SWAP_OP) return null;
        const { before, after } = args as SwapArgs<T>;
        return stateSwap(holder.current, { before: read(before), after: read(after) }, entry.label);
      },
    });
    // One saved past the state this opens on (a draft the caller would not keep) steps back to it, leaving the later
    // steps to redo. One that never passed through it would step from values that are not on screen, and is dropped.
    const saved = kept.current?.load();
    // A save it cannot read (a malformed step) or a strict restore that cannot rebuild a step leaves the history
    // empty, as no save would.
    try {
      const back = saved ? stepsBackTo(saved, holder.current.value, read) : null;
      if (saved && back !== null) {
        created.restore(saved.history);
        for (let n = 0; n < back; n += 1) created.undo();
      }
    } catch {}
    return created;
  }, []);
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [previewing, setPreviewing] = useState<{ readonly value: T } | null>(null);

  useEffect(
    () =>
      history.subscribe(() => {
        // Whatever moved the history (a commit, an undo, a redo) leaves the preview drawn over a state it no longer is.
        setPreviewing(null);
        rerender();
      }),
    [history],
  );
  useSavedLabHistory(history, holder, kept.current);

  const update = useCallback(
    (next: T, key: string, label = key) => {
      setPreviewing(null);
      if (Object.is(holder.current.value, next)) return;
      history.apply(stateSwap(holder.current, { before: holder.current.value, after: next }, label, key), label);
    },
    [history],
  );

  const preview = useCallback((next: T) => setPreviewing({ value: next }), []);
  const cancelPreview = useCallback(() => setPreviewing(null), []);
  const undo = useCallback(() => {
    setPreviewing(null);
    history.undo();
  }, [history]);
  const redo = useCallback(() => {
    setPreviewing(null);
    history.redo();
  }, [history]);

  return {
    state: previewing ? previewing.value : holder.current.value,
    committed: holder.current.value,
    update,
    preview,
    cancelPreview,
    undo,
    redo,
    canUndo: history.canUndo(),
    canRedo: history.canRedo(),
    history,
  };
}
