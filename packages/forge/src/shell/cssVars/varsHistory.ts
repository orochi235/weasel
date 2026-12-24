import { createHistory, type SerializedHistory, type SwapArgs, useLatest } from '@weasel-js/core';
import { type TokenScale, useKeptValues, usePersistedState, useTrialId } from '@weasel-js/labkit';
import { useKitSetting } from '@weasel-js/react';
import { HISTORY_COALESCE_MS } from '@weasel-js/ui/kit-settings';
import { type RefObject, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { deepEqual } from '@weasel-js/registry';
import { type CssOverrides, OVERRIDES_VALUE } from './overrides';
import * as ops from '@weasel-js/core/ops';

/** What an edit in the panel changes: the trial's overrides, and the scale each group's were generated from. */
export interface VarsState {
  readonly overrides: CssOverrides;
  readonly scales: Readonly<Record<string, TokenScale>>;
}

/** The trial's record of its scale edits. */
export const SCALES_VALUE = 'fg-css-vars-scales';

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
  /** The state without any preview in force: what a cancel would put back. */
  committed(): VarsState;
  /**
   * Put `next` in force as one step back, from the state before any preview since the last commit. Commits in one
   * tick are one step, as are those sharing a `key` close together.
   */
  commit(next: VarsState, key: string): void;
  /** Put `next` in force as a preview: no step, until a commit makes the previews since the last one a single step. */
  preview(next: VarsState): void;
  /** Put back the state the previews since the last commit began from. */
  cancel(): void;
  /** Go one step back or forward, letting go of any preview. Nothing at all where there is no such step. */
  step(to: 'undo' | 'redo'): void;
  canUndo: boolean;
  canRedo: boolean;
  /**
   * Take what a save wrote out of the state with `clean`, and forget every step: `before`, the committed state the save
   * began from, is the one state left to go back to, cleaned too, where an edit has been made since. A preview in
   * force stays in force, cleaned, and its cancel puts back the cleaned committed state. From a view that has
   * unmounted it acts on the trial as it now stands, and does nothing once the trial is closed.
   */
  settle(before: VarsState, clean: (state: VarsState) => VarsState): void;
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
  const records = useTrialRecords(state);
  // Set while a step is recorded whose state is already in force, or is about to be put there.
  const muted = useRef(false);
  const emit = (to: VarsState) => {
    if (muted.current || records.closed()) return;
    const from = current();
    ahead.current = to;
    latestApply.current(from, to);
    records.wrote();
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
    if (records.closed()) return;
    setOpened((was) => (was.history === history ? { ...was, from: next } : was));
    setStored(next);
  };
  const keep = () => store(history.canUndo() || history.canRedo() ? history.serialize() : null);

  // The key of the tick's first commit, which the rest of the tick's commits take so they merge into it.
  const tick = useRef<string | null>(null);

  const unmountedRef = useRef(false);
  const own: VarsHistory = {
    current,
    committed: () => previews.before() ?? current(),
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
      if (!(to === 'undo' ? history.canUndo() : history.canRedo())) return;
      previews.take();
      history[to]();
      keep();
    },
    canUndo: history.canUndo(),
    canRedo: history.canRedo(),
    settle(before, clean) {
      if (unmountedRef.current) {
        if (records.closed()) return;
        // This view's state stopped at its unmount, and the trial may have been edited in another since.
        ahead.current = records.read() ?? current();
      }
      const previewed = previews.before();
      const next = clean(previewed ?? current());
      const back = clean(before);
      const shown = previewed ? clean(current()) : next;
      history.clear();
      if (!deepEqual(back, next)) {
        muted.current = true;
        try {
          history.applyOps([swap(back, next)], 'edit vars');
        } finally {
          muted.current = false;
        }
      }
      if (previewed) previews.rebase(next);
      // Straight to `shown`: going by `back` would clear an edit made since from the frame, then put it back.
      emit(shown);
      keep();
    },
  };
  return useActingView(trialId, own, unmountedRef);
}

/** The trial's records as they stand now, which a view's own state stops following once it unmounts. */
function useTrialRecords(state: VarsState) {
  const kept = useKeptValues({ scope: 'trial' });
  // Whether the trial has had an overrides record, whose absence then says it was closed.
  const recorded = useRef(false);
  useEffect(() => {
    if (kept?.read(OVERRIDES_VALUE) !== undefined) recorded.current = true;
  }, [kept, state]);
  return {
    closed: () => kept !== null && recorded.current && kept.read(OVERRIDES_VALUE) === undefined,
    /** Told of each write, which leaves a record. */
    wrote() {
      recorded.current = true;
    },
    /** Null with nothing keeping records. */
    read: (): VarsState | null => kept && { overrides: kept.read(OVERRIDES_VALUE) ?? {}, scales: kept.read(SCALES_VALUE) ?? {} },
  };
}

/**
 * Registers `own` as a view of the trial, and returns the history to act through: `own`, until it unmounts and another
 * view of the trial is mounted, since a view's state stops at its unmount. `unmountedRef` is kept to whether `own` has.
 */
function useActingView(trialId: string | null, own: VarsHistory, unmountedRef: RefObject<boolean>): VarsHistory {
  const latestOwn = useLatest(own);
  useEffect(() => {
    unmountedRef.current = false;
    if (trialId === null) return;
    mountedViews.set(trialId, [...(mountedViews.get(trialId) ?? []), latestOwn]);
    return () => {
      unmountedRef.current = true;
      const rest = (mountedViews.get(trialId) ?? []).filter((view) => view !== latestOwn);
      if (rest.length > 0) mountedViews.set(trialId, rest);
      else mountedViews.delete(trialId);
    };
  }, [trialId, latestOwn, unmountedRef]);
  const acting = () => (unmountedRef.current && trialId !== null ? mountedViews.get(trialId)?.at(-1)?.current : undefined) ?? own;
  return {
    current: () => acting().current(),
    committed: () => acting().committed(),
    commit: (next, key) => acting().commit(next, key),
    preview: (next) => acting().preview(next),
    cancel: () => acting().cancel(),
    step: (to) => acting().step(to),
    canUndo: own.canUndo,
    canRedo: own.canRedo,
    settle: (before, clean) => acting().settle(before, clean),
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
    /** The state from before the previews, which stay open; null where none was previewed. */
    before: () => before.current,
    /** Makes `state` what the open previews began from. */
    rebase(state: VarsState) {
      before.current = state;
    },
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
