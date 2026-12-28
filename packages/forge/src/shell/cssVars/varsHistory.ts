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

/**
 * An edit as a change to whatever state it lands on, and the tokens it writes, a scale's steps counted as its tokens:
 * a commit made while another gesture's preview is open applies to the state from before the preview, and the preview
 * stays open over it.
 */
export interface VarsChange {
  readonly tokens: readonly string[];
  readonly apply: (state: VarsState) => VarsState;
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
   * Put `change` in force as one step back. Where it writes a token the open previews write, it is their gesture's
   * release: the previews' state with `change` applied is the step from the state before them. Otherwise `change`
   * applies to that state, the step is recorded from it, and the previews stay open over it, so a cancel puts back the
   * state with `change`. Commits in one tick are one step, as are those sharing a `key` close together. No step where the
   * state would not change, and none left where the commits made one end at the state it began from.
   */
  commit(change: VarsChange, key: string): void;
  /** Put `change` in force as a preview: no step, until a commit makes the previews since the last one a single step. */
  preview(change: VarsChange): void;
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
 * outlives a reload. `apply` puts a state in force.
 */
export function useVarsHistory(state: VarsState, apply: (to: VarsState) => void): VarsHistory {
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
    ahead.current = to;
    latestApply.current(to);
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

  const dropEmptyStep = useEmptySteps();

  // The key of the tick's first commit, which the rest of the tick's commits take so they merge into it.
  const tick = useRef<string | null>(null);

  const unmountedRef = useRef(false);
  const own: VarsHistory = {
    current,
    committed: () => previews.before() ?? current(),
    commit(change, key) {
      const before = previews.before();
      // Another gesture's preview stays open over the commit, which steps from the state the preview began from.
      const beside = before !== null && !previews.writes(change.tokens);
      const from = before ?? current();
      const next = change.apply(beside ? before : current());
      if (deepEqual(from, next)) {
        if (beside) return;
        // A release back where its drag began leaves no step, but its preview is let go of.
        if (previews.take() !== null) emit(next);
        return;
      }
      sameTick.current = tick.current !== null;
      if (tick.current === null) {
        tick.current = key;
        queueMicrotask(() => {
          tick.current = null;
        });
      }
      if (beside) muted.current = true;
      else previews.take();
      try {
        history.applyOps([swap(from, next, tick.current)], 'edit vars');
        // The state is in force already.
        muted.current = true;
        dropEmptyStep(history, from, next);
      } finally {
        sameTick.current = false;
        muted.current = false;
      }
      if (beside) {
        previews.rebase(next);
        emit(change.apply(current()));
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
      emit(shown);
      keep();
    },
  };
  return useActingView(trialId, own, unmountedRef);
}

/**
 * Takes the step a commit from `from` just made or merged into off `history` where it ends at `now`, the state it
 * began from: merging settles a step's ends only once the commit is recorded.
 */
function useEmptySteps() {
  // The state the step on top of the history began from.
  const began = useRef<VarsState | null>(null);
  return (history: ReturnType<typeof createHistory>, from: VarsState, now: VarsState) => {
    if (history.entries().undo.at(-1)?.pushes === 1) began.current = from;
    if (began.current === null || !deepEqual(began.current, now)) return;
    history.undo();
    history.dropRedo();
  };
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
    commit: (change, key) => acting().commit(change, key),
    preview: (change) => acting().preview(change),
    cancel: () => acting().cancel(),
    step: (to) => acting().step(to),
    canUndo: own.canUndo,
    canRedo: own.canRedo,
    settle: (before, clean) => acting().settle(before, clean),
  };
}

/**
 * Previews put in force by `emit`, the state from before them, which the next commit's step goes back to, and the
 * tokens they write.
 */
function usePreviews(current: () => VarsState, emit: (to: VarsState) => void) {
  const before = useRef<VarsState | null>(null);
  const written = useRef<ReadonlySet<string>>(new Set());
  const take = (): VarsState | null => {
    const was = before.current;
    before.current = null;
    written.current = new Set();
    return was;
  };
  return {
    /** The state from before the previews, which stay open; null where none was previewed. */
    before: () => before.current,
    /** Makes `state` what the open previews began from. */
    rebase(state: VarsState) {
      before.current = state;
    },
    /** Whether the open previews write any of `tokens`. */
    writes: (tokens: readonly string[]) => tokens.some((token) => written.current.has(token)),
    /** The state from before the previews, letting go of it; null where none was previewed. */
    take,
    preview(change: VarsChange) {
      before.current ??= current();
      written.current = new Set([...written.current, ...change.tokens]);
      emit(change.apply(current()));
    },
    cancel() {
      const was = take();
      if (was) emit(was);
    },
  };
}
