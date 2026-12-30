import { useLatest } from '@weasel-js/core';
import { useKitSetting } from '@weasel-js/react';
import { HISTORY_COALESCE_MS } from '@weasel-js/ui/kit-settings';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useVarsSession, type VarsView } from './varsSession';
import type { VarsChange, VarsState } from './varsState';

/** The CSS variable edits of one trial, as one of its views makes them. Its actions work after the view unmounts. */
export interface VarsHistory {
  /** The state without any preview in force, as the trial's records hold it when asked: the same object until it changes. */
  committed(): VarsState;
  /**
   * Put `change` in force as one step back from the committed state. Where it writes a token this view's open previews
   * write, it is their gesture's release, and the step takes them in; otherwise they stay open over it, as another
   * view's always do. Commits in one tick are one step, as are those sharing a `key` close together. No step where the
   * state would not change, and none left where the commits made one end at the state it began from.
   */
  commit(change: VarsChange, key: string): void;
  /** Put `change` in force as a preview, which no record holds, until a commit takes it in or this view unmounts. */
  preview(change: VarsChange): void;
  /** Let go of this view's previews, leaving every commit and every other view's previews. */
  cancel(): void;
  /** Go one step back or forward, letting go of this view's previews. Nothing at all where there is no such step. */
  step(to: 'undo' | 'redo'): void;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  /**
   * Take what a save wrote out of the committed state with `clean`, and forget every step: `before`, the committed
   * state the save began from, is the one state left to go back to, cleaned too, where an edit has been made since.
   * Previews stay open. Does nothing once the trial is closed.
   */
  settle(before: VarsState, clean: (state: VarsState) => VarsState): void;
}

/** The state the trial this is rendered inside shows, and its history, kept with the trial so it outlives a reload. */
export function useVarsHistory(): { readonly state: VarsState; readonly history: VarsHistory } {
  const session = useVarsSession();
  const coalesceMs = useLatest(useKitSetting('history.coalesceMs') ?? HISTORY_COALESCE_MS);
  const [view] = useState<VarsView>(() => ({ coalesceMs: () => coalesceMs.current }));
  useEffect(() => session.attach(view), [session, view]);
  const { state, canUndo, canRedo } = useSyncExternalStore(session.subscribe, session.shown, session.shown);
  // Apart from the flags, so an edit that turns undo on leaves each action the same function.
  const actions = useMemo<Omit<VarsHistory, 'canUndo' | 'canRedo'>>(
    () => ({
      committed: session.committed,
      commit: (change, key) => session.commit(view, change, key),
      preview: (change) => session.preview(view, change),
      cancel: () => session.cancel(view),
      step: (to) => session.step(view, to),
      settle: session.settle,
    }),
    [session, view],
  );
  const history = useMemo<VarsHistory>(() => ({ ...actions, canUndo, canRedo }), [actions, canUndo, canRedo]);
  return { state, history };
}
