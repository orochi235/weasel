import { createPart } from '@weasel-js/registry';
import type { InstrumentList } from '../instrument/types';
import { resetTrial as resetTrialOp } from '../trial/trialOps';
import { compareSnapshotOrder } from './labRecords';
import { restartingOwnUndo } from './ownUndo';
import { loadedFrom, snapshotOf } from './snapshots';
import { staleTrialsOf } from './staleTrials';
import { announceTrialRestart, markTrialRestart, type TrialRestartKind } from './trialRestarts';
import type { InstrumentHooks, LabStoreState, SavedSnapshot } from './types';

/** A snapshot is stale only while the store holds the object whose migration failed. */
export const staleSnapshotsOf = createPart((_store: object) => new WeakSet<SavedSnapshot>());

/** The store's actions that save a trial, or put one back: to a snapshot, or to what it opened on. */
export interface SnapshotActions {
  saveSnapshot: (trialId: string, name: string) => void;
  /** Load a snapshot over a trial, starting its undo afresh. */
  loadSnapshot: (snapshotId: string, trialId: string) => void;
  deleteSnapshot: (snapshotId: string) => void;
  listSnapshots: (trialId?: string) => SavedSnapshot[];
  /** Return a trial to what it opened on under `instruments`, keeping its id, place and marks,
   *  and start its undo afresh. */
  resetTrial: (trialId: string, instruments: InstrumentList) => void;
}

/** {@link SnapshotActions} writing through the store's `set`, announcing on `api`, and reading the
 *  instrument hooks in force at each call. */
export function snapshotActions(
  set: (next: (s: LabStoreState) => Partial<LabStoreState>) => void,
  get: () => LabStoreState,
  api: object,
  hooks: () => InstrumentHooks,
): SnapshotActions {
  // `trials`, computed first, is all that can throw: a replacement that fails leaves the trial, its histories and
  // its listeners as they were. The announcement comes after the write, since its listeners read the new state.
  const restart = (
    trialId: string,
    trials: LabStoreState['trials'],
    kind: TrialRestartKind,
  ): void =>
    restartingOwnUndo(api, trialId, () => {
      staleTrialsOf(api).delete(trialId);
      markTrialRestart(api, trialId, kind, trials);
      set(() => ({ trials }));
      announceTrialRestart(api, trialId);
    });
  return {
    saveSnapshot: (trialId, name) => {
      const trial = get().trials.find((w) => w.id === trialId);
      if (!trial) return;
      if (staleTrialsOf(api).has(trialId)) {
        console.warn(
          `[labkit] saveSnapshot: trial "${trialId}" holds state its instrument's current definition cannot read; refusing to snapshot it`,
        );
        return;
      }
      const snapshot = snapshotOf(trial, name, hooks(), get().savedSnapshots);
      set((s) => ({ savedSnapshots: [...s.savedSnapshots, snapshot] }));
    },

    loadSnapshot: (snapshotId, trialId) => {
      const snapshot = get().savedSnapshots.find((sn) => sn.id === snapshotId);
      if (!snapshot) return;
      const trial = get().trials.find((w) => w.id === trialId);
      if (!trial) return;
      if (staleSnapshotsOf(api).has(snapshot)) {
        console.warn(
          `[labkit] loadSnapshot: snapshot "${snapshotId}" could not be migrated; refusing to load`,
        );
        return;
      }
      if (snapshot.instrumentName !== trial.instrumentName) {
        console.warn(
          `[labkit] loadSnapshot: instrument mismatch (snapshot=${snapshot.instrumentName}, trial=${trial.instrumentName}); refusing to load`,
        );
        return;
      }
      const loaded = loadedFrom(trial, snapshot, hooks());
      restart(
        trialId,
        get().trials.map((w) => (w.id === trialId ? loaded : w)),
        'load',
      );
    },

    deleteSnapshot: (snapshotId) => {
      set((s) => ({
        savedSnapshots: s.savedSnapshots.filter((sn) => sn.id !== snapshotId),
      }));
    },

    listSnapshots: (trialId) => {
      const all = get().savedSnapshots;
      const filtered = trialId !== undefined ? all.filter((sn) => sn.trialId === trialId) : all;
      return [...filtered].sort((a, b) =>
        a.savedAt === b.savedAt ? compareSnapshotOrder(a, b) : compareSnapshotOrder(b, a),
      );
    },

    resetTrial: (trialId, instruments) => {
      if (!get().trials.some((w) => w.id === trialId)) return;
      restart(trialId, resetTrialOp(get().trials, trialId, instruments), 'reset');
    },
  };
}
