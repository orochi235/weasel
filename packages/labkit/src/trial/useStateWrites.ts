import { type RefObject, useCallback } from 'react';
import { useStore } from 'zustand/react';
import type { LabStore } from '../state/store';
import type { TrialRecord } from '../state/types';
import type { TrialSnapshot } from './useTrialSnapshot';
import type { useWriteGestures } from './useWriteGestures';
import { STATE_PATH, type WriteGesture } from './writeGesture';

/** A write of a trial's state: the next state, or what makes it from the one stored. */
export type StateWrite = (next: unknown) => void;

/** What `useStateWrites` reads. */
export interface StateWritesOptions {
  store: LabStore;
  trialId: string;
  stored: () => TrialRecord | undefined;
  snapshot: TrialSnapshot;
  /** The gesture the trial's last write began or continued, which a settling write ends. */
  lastWriteRef: RefObject<WriteGesture | null>;
  gestures: Pick<
    ReturnType<typeof useWriteGestures>,
    'continuing' | 'keyFor' | 'recordWrite' | 'takeBackIfUnchanged'
  >;
}

/** A trial's state writes: `setState` makes a step of each call, except one that settles a run of `draftState`. */
export function useStateWrites({
  store,
  trialId,
  stored,
  snapshot,
  lastWriteRef,
  gestures,
}: StateWritesOptions): { setState: StateWrite; draftState: StateWrite } {
  const { continuing, keyFor, recordWrite, takeBackIfUnchanged } = gestures;
  const updateTrialState = useStore(store, (s) => s.updateTrialState);

  const setState = useCallback<StateWrite>(
    (next) => {
      const settles = continuing(STATE_PATH) !== null;
      if (!settles) snapshot('state.change');
      updateTrialState(trialId, next);
      if (!settles) return;
      takeBackIfUnchanged();
      lastWriteRef.current = null;
    },
    [continuing, snapshot, updateTrialState, trialId, takeBackIfUnchanged, lastWriteRef],
  );

  const draftState = useCallback<StateWrite>(
    (next) => {
      const before = stored();
      if (!before) return;
      const value = typeof next === 'function' ? next(before.state) : next;
      if (Object.is(value, before.state)) return;
      const same = continuing(STATE_PATH);
      recordWrite(STATE_PATH, true, same, keyFor(same));
      updateTrialState(trialId, () => value);
    },
    [stored, continuing, recordWrite, keyFor, updateTrialState, trialId],
  );

  return { setState, draftState };
}
