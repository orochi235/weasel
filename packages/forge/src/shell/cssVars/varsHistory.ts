import { createHistory, type SerializedHistory, type SwapArgs, useLatest } from '@weasel-js/core';
import { type TokenScale, usePersistedState, useTrialId } from '@weasel-js/labkit';
import { useKitSetting } from '@weasel-js/react';
import { HISTORY_COALESCE_MS } from '@weasel-js/ui/kit-settings';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CssOverrides } from './overrides';
import * as ops from '@weasel-js/core/ops';

/** What an edit in the panel changes: the trial's overrides, and the scale each group's were generated from. */
export interface VarsState {
  readonly overrides: CssOverrides;
  readonly scales: Readonly<Record<string, TokenScale>>;
}

const SWAP = 'fg.vars.swap';

/** A history, and the trial and serialization it was opened from or last wrote. */
interface Opened {
  readonly trialId: string | null;
  readonly from: SerializedHistory | null;
  readonly history: ReturnType<typeof createHistory>;
}
/** The history is kept with the trial, so it is held to a count. */
const LIMIT = 100;

/** Each trial's mounted views' histories, latest last: a history held past its own view's unmount acts through one. */
const mountedViews = new Map<string, { readonly current: VarsHistory }[]>();

export interface VarsHistory {
  /** The state as the last edit or step left it, ahead of the render that shows it. */
  current(): VarsState;
  /**
   * Put `next` in force as one step back, from the state before any preview since the last commit. Commits in one
   * tick are one step, as are those sharing a `key` close together.
   */
  commit(next: VarsState, key: string): void;
  /** Put `next` in force as a preview: no step, until a commit makes the previews since the last one a single step. */
  preview(next: VarsState): void;
  /** Put back the state the previews since the last commit began from. */
  cancel(): void;
  step(to: 'undo' | 'redo'): void;
  canUndo: boolean;
  canRedo: boolean;
  /**
   * Put `next` in force and forget every step: nothing before it can be gone back to, but `back`, kept as the one step
   * back from `next` without ever being put in force.
   */
  reset(next: VarsState, back?: VarsState): void;
}

/**
 * The undo history of the CSS variable edits of the trial this is rendered inside, kept with the trial so it
 * outlives a reload. `apply` puts a state in force, given the one it replaces.
 */
export function useVarsHistory(state: VarsState, apply: (from: VarsState, to: VarsState) => void): VarsHistory {
  const trialId = useTrialId();
  const [stored, setStored] = usePersistedState<SerializedHistory | null>('fg-css-vars-history', null, { scope: 'trial' });
  const rendered = useLatest(state);
  const coalesceMs = useLatest(useKitSetting('history.coalesceMs') ?? HISTORY_COALESCE_MS);
  // What an edit left, until the render that shows it: a second edit in the same tick starts from here.
  const ahead = useRef<VarsState | null>(null);
  useEffect(() => {
    ahead.current = null;
  }, [state]);
  const current = () => ahead.current ?? rendered.current;
  const latestApply = useLatest(apply);
  const emit = (to: VarsState) => {
    const from = current();
    ahead.current = to;
    latestApply.current(from, to);
  };
  const previews = usePreviews(current, emit);
  const swap = (before: VarsState, after: VarsState, coalesceKey?: string) =>
    ops.swap({ name: SWAP, label: 'edit vars', before, after, emit, ...(coalesceKey !== undefined ? { coalesceKey } : {}) });

  // Set while a commit after the tick's first applies, which merges into it whatever the window is.
  const sameTick = useRef(false);

  const open = (from: SerializedHistory | null): Opened => {
    const history = createHistory(null, {
      coalesceWindowMs: () => (sameTick.current ? Number.POSITIVE_INFINITY : coalesceMs.current),
      historyLimit: LIMIT,
      rebuildOp: (name, args) => {
        const { before, after } = args as SwapArgs<VarsState>;
        return name === SWAP ? swap(before, after) : null;
      },
    });
    if (from) history.restore(from);
    return { trialId, from, history };
  };
  const [opened, setOpened] = useState(() => open(stored));
  // A serialization this view did not write came from another view of the trial: take it up rather than write over it.
  const stale = opened.trialId !== trialId || opened.from !== stored;
  const live = stale ? open(stored) : opened;
  if (stale) setOpened(live);
  const { history } = live;
  useSyncExternalStore(history.subscribe, history.getVersion);
  const store = (next: SerializedHistory | null) => {
    setOpened((was) => (was.history === history ? { ...was, from: next } : was));
    setStored(next);
  };
  const keep = () => store(history.canUndo() || history.canRedo() ? history.serialize() : null);

  // The key of the tick's first commit, which the rest of the tick's commits take so they merge into it.
  const tick = useRef<string | null>(null);

  const own: VarsHistory = {
    current,
    commit(next, key) {
      sameTick.current = tick.current !== null;
      if (tick.current === null) {
        tick.current = key;
        queueMicrotask(() => {
          tick.current = null;
        });
      }
      const from = previews.take() ?? current();
      try {
        history.applyOps([swap(from, next, tick.current)], 'edit vars');
      } finally {
        sameTick.current = false;
      }
      keep();
    },
    preview: previews.preview,
    cancel: previews.cancel,
    step(to) {
      previews.take();
      history[to]();
      keep();
    },
    canUndo: history.canUndo(),
    canRedo: history.canRedo(),
    reset(next, back) {
      previews.take();
      history.clear();
      if (back === undefined) {
        emit(next);
        store(null);
        return;
      }
      history.applyOps([swap(back, next)], 'edit vars');
      keep();
    },
  };
  const latestOwn = useLatest(own);
  const unmounted = useRef(false);
  useEffect(() => {
    unmounted.current = false;
    if (trialId === null) return;
    mountedViews.set(trialId, [...(mountedViews.get(trialId) ?? []), latestOwn]);
    return () => {
      unmounted.current = true;
      const rest = (mountedViews.get(trialId) ?? []).filter((view) => view !== latestOwn);
      if (rest.length > 0) mountedViews.set(trialId, rest);
      else mountedViews.delete(trialId);
    };
  }, [trialId, latestOwn]);
  // A save that lands after its view unmounted acts on the trial's view mounted since, if there is one: this view's
  // state stopped at its unmount, and resetting to it would undo every edit made after.
  const acting = () => (unmounted.current && trialId !== null ? mountedViews.get(trialId)?.at(-1)?.current : undefined) ?? own;
  return {
    current: () => acting().current(),
    commit: (next, key) => acting().commit(next, key),
    preview: (next) => acting().preview(next),
    cancel: () => acting().cancel(),
    step: (to) => acting().step(to),
    canUndo: own.canUndo,
    canRedo: own.canRedo,
    reset: (next, back) => acting().reset(next, back),
  };
}

/** Previews put in force by `emit`, and the state from before them, which the next commit's step goes back to. */
function usePreviews(current: () => VarsState, emit: (to: VarsState) => void) {
  const before = useRef<VarsState | null>(null);
  const take = (): VarsState | null => {
    const was = before.current;
    before.current = null;
    return was;
  };
  return {
    /** The state from before the previews, letting go of it; null where none was previewed. */
    take,
    preview(next: VarsState) {
      before.current ??= current();
      emit(next);
    },
    cancel() {
      const was = take();
      if (was) emit(was);
    },
  };
}
