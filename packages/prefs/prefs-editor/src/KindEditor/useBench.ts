import { useRef, useState, useSyncExternalStore } from 'react';
import { createHistory } from '@weasel-js/core';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import type { PrefLeaf } from '@weasel-js/prefs';
import { swapOp } from '@weasel-js/prefs/edit';
import { HISTORY_COALESCE_MS } from '@weasel-js/ui/kit-settings';

/** A state every surface on the bench is drawn in at once. */
export type BenchHold = 'disabled' | 'readOnly' | 'mixed' | 'error' | 'changed';

/** What the bench shows: the sample leaf, the value every surface shares, and the states they are drawn in. */
export interface Bench {
  leaf: PrefLeaf;
  sample: object;
  /** A stored sample, including an explicitly cleared value. Omit to use the leaf's default. */
  stored?: { value: unknown };
  holds: readonly BenchHold[];
}

export interface BenchDocument {
  bench: Bench;
  /** Replace the bench as one undo step; steps sharing a `coalesceKey` close together are one. */
  commit(change: Partial<Bench> | ((before: Bench) => Partial<Bench> | undefined), coalesceKey?: string): void;
  step(to: 'undo' | 'redo'): void;
  canUndo: boolean;
  canRedo: boolean;
}

/** The bench and its undo history: a change of kind, an attribute, the value, or a state is each a step. */
export function useBench(initial: () => Bench): BenchDocument {
  const [bench, setBench] = useState(initial);
  const latest = useLatest(bench);
  const coalesceMs = useLatest(useKitSetting('history.coalesceMs') ?? HISTORY_COALESCE_MS);
  // `latest` lags a render behind a step; the value handed on last is what the next commit swaps from.
  const held = useRef<Bench | null>(null);
  const hand = (next: Bench) => {
    held.current = next;
    setBench(next);
  };
  const [history] = useState(() => createHistory(null, { coalesceWindowMs: () => coalesceMs.current }));
  useSyncExternalStore(history.subscribe, history.getVersion, history.getVersion);
  return {
    bench,
    commit(change, coalesceKey) {
      const before = held.current ?? latest.current;
      const patch = typeof change === 'function' ? change(before) : change;
      if (!patch) return;
      const next = { ...before, ...patch };
      if (deepEqual(before.stored, next.stored) && deepEqual(before.holds, next.holds)
        && before.sample === next.sample && deepEqual(before.leaf, next.leaf)) return;
      history.applyOps([swapOp(before, next, hand, coalesceKey)], 'edit kind bench');
    },
    step: (to) => history[to](),
    canUndo: history.canUndo(),
    canRedo: history.canRedo(),
  };
}
