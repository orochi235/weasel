import { type ClockRegistry, clockPosition } from '@weasel-js/clock';
import { freshId } from '@weasel-js/registry';
import { trialClockDeclarations } from '../clock/trialDeclarations';
import { markTrialLoaded } from '../clock/trialLoads';
import type { LabStore } from '../state/store';
import type { LabCommands } from './LabContext';

/**
 * A lab's snapshot save and load, which also carry a trial's own clock: a save
 * records where the clock stands now, and a load has the trial reopen its clock
 * where the snapshot's stood, paused, in the pass it stood in, or fresh for a
 * snapshot with none.
 */
export function snapshotCommands(
  store: LabStore,
  clocks: ClockRegistry,
): Pick<LabCommands, 'saveSnapshot' | 'loadSnapshot'> {
  const ownClock = (trialId: string) => {
    const handle = clocks.get(trialId);
    return handle && handle !== clocks.shared ? handle : null;
  };
  return {
    saveSnapshot: (trialId, name) => {
      const current = store.getState();
      const taken = new Set(
        current.savedSnapshots.filter((s) => s.trialId === trialId).map((s) => s.name),
      );
      const fallback = freshId('Snapshot', taken, { from: taken.size + 1, sep: ' ' });
      const handle = ownClock(trialId);
      // Measured against the declaration the trial's clock took up, under its resolved config, as the clock's own
      // writes are: one worked out from the stored config would record an automatic duration as an override.
      const declared = trialClockDeclarations(store).get(trialId);
      // The record lags a playing clock, and holds nothing for one never moved.
      if (handle && declared?.kind === 'own') {
        const { spec } = declared;
        current.updateTrialClock(
          trialId,
          clockPosition(handle.clock, spec.duration, spec.origin, spec.loop),
        );
      }
      store.getState().saveSnapshot(trialId, name ?? fallback);
    },
    loadSnapshot: (trialId, snapshotId) => {
      const before = store.getState().trials.find((w) => w.id === trialId);
      store.getState().loadSnapshot(snapshotId, trialId);
      const after = store.getState().trials.find((w) => w.id === trialId);
      // The trial reopens its clock from the record the load wrote, in the commit that renders it.
      if (after !== before) markTrialLoaded(store, trialId);
    },
  };
}
