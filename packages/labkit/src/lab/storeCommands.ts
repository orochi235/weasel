import type { ClockRegistry } from '@weasel-js/clock';
import { useMemo } from 'react';
import { useStore } from 'zustand/react';
import type { LabMarks } from '../annotations/labMarks';
import type { ConfigRule, LeafRenderer } from '../config/types';
import type { InstrumentList } from '../instrument/types';
import type { LabStore } from '../state/store';
import type { TrialRecord } from '../state/types';
import {
  addTrial as addTrialOp,
  cloneTrial as cloneTrialOp,
  closeTrial as closeTrialOp,
  reorderTrials as reorderTrialsOp,
  swapTrial as swapTrialOp,
} from '../trial/trialOps';
import { markTrialReset } from '../trial/trialResets';
import type { LabCommands } from './LabContext';
import { snapshotCommands, useLoadHolds } from './snapshotCommands';
import type { TrialLayout } from './Workspace';
import { trialLayoutKey } from './workspaceStore';

/** What a lab's commands read besides its store. */
export interface StoreCommandsOptions {
  instruments: InstrumentList;
  clocks: ClockRegistry;
  focusedTrialId: string | null;
  /** The focused trial as it stands when called, a `focus` made since the last render included. */
  focusedNow(): string | null;
  /** Move the focus to a trial: one a command opened, or put in the focused one's place. */
  focus(id: string): void;
  configRules?: readonly ConfigRule[] | undefined;
  renderers?: Record<string, LeafRenderer> | undefined;
  marks: LabMarks;
}

/** A lab's commands, each written against `store`. */
export function useStoreCommands(
  store: LabStore,
  {
    instruments,
    clocks,
    focusedTrialId,
    focusedNow,
    focus,
    configRules,
    renderers,
    marks,
  }: StoreCommandsOptions,
): LabCommands {
  const savedSnapshots = useStore(store, (s) => s.savedSnapshots);
  const mode = useStore(store, (s) => s.mode);
  const loadHolds = useLoadHolds(store);
  const { shown, switched, set, hold } = marks;
  return useMemo<LabCommands>(() => {
    const replaceTrials = (next: TrialRecord[]): void => {
      const currentById = new Map(store.getState().trials.map((w) => [w.id, w]));
      const merged = next.map((w) => currentById.get(w.id) ?? w);
      store.setState({ trials: merged });
    };
    const replaceAndFocusAdded = (next: TrialRecord[]): string | null => {
      const before = new Set(store.getState().trials.map((w) => w.id));
      replaceTrials(next);
      const added = next.find((w) => !before.has(w.id));
      if (added) focus(added.id);
      return added?.id ?? null;
    };

    return {
      instruments,
      addTrial: (instrumentName, options) =>
        replaceAndFocusAdded(
          addTrialOp(store.getState().trials, instruments, instrumentName, options),
        ),
      cloneTrial: (id) => {
        replaceAndFocusAdded(cloneTrialOp(store.getState().trials, id, instruments));
      },
      closeTrial: (id) => {
        const current = store.getState();
        // A lab keeps its last trial; `closeTrialOp` is what says whether this is it.
        if (closeTrialOp(current.trials, id) !== current.trials) current.removeTrial(id);
      },
      reorderTrials: (ids) => {
        replaceTrials(reorderTrialsOp(store.getState().trials, ids));
      },
      swapTrial: (id, instrumentName, options) => {
        const current = store.getState();
        const next = swapTrialOp(current.trials, instruments, id, instrumentName, options);
        if (next === current.trials) return null;
        const record = next[current.trials.findIndex((w) => w.id === id)] as TrialRecord;
        // Read before the swap, while `id` is still one of the trials.
        const focused = focusedNow() === id;
        // Written before the tile registers, which is when the grid reads it.
        const { [trialLayoutKey(id)]: extent, ...layoutRest } = current.layout as TrialLayout;
        if (extent) current.setLayout({ ...layoutRest, [trialLayoutKey(record.id)]: extent });
        replaceTrials(next);
        if (focused) focus(record.id);
        return record.id;
      },
      focusedTrialId,
      focusTrial: focus,
      resetTrial: (id) => {
        const before = store.getState().trials;
        store.getState().resetTrial(id, instruments);
        if (store.getState().trials === before) return;
        markTrialReset(store, id);
        const handle = clocks.get(id);
        // The lab's clock is every trial's on it, so resetting one leaves it.
        if (handle !== clocks.shared) handle?.reset();
      },
      savedSnapshots,
      ...snapshotCommands(store, clocks, instruments, loadHolds),
      deleteSnapshot: (snapshotId) => {
        store.getState().deleteSnapshot(snapshotId);
      },
      mode,
      setMode: (m) => {
        store.getState().setMode(m);
      },
      marks: shown,
      marksSwitch: switched,
      setMarks: set,
      holdMarks: hold,
      configRules,
      renderers,
    };
  }, [
    clocks,
    loadHolds,
    instruments,
    focusedTrialId,
    focusedNow,
    focus,
    savedSnapshots,
    mode,
    store,
    configRules,
    renderers,
    shown,
    switched,
    set,
    hold,
  ]);
}
