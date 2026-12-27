import { type ClockRegistry, clockPosition } from '@weasel-js/clock';
import { freshId } from '@weasel-js/registry';
import { awaitsPosition } from '../clock/recordPlayhead';
import { trialClockDeclarations } from '../clock/trialDeclarations';
import type { LabStore } from '../state/store';
import type { LabCommands } from './LabContext';

/**
 * A lab's snapshot save and load. A save records where the trial's own clock stands now; the trial reopens its clock
 * from what a load writes.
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
      // The record lags a playing clock, and holds nothing for one never moved. One waiting for a stored position
      // stands short of what the record holds.
      if (handle && declared?.kind === 'own' && !awaitsPosition(handle)) {
        const { spec } = declared;
        current.updateTrialClock(
          trialId,
          clockPosition(handle.clock, spec.duration, spec.origin, spec.loop),
        );
      }
      store.getState().saveSnapshot(trialId, name ?? fallback);
    },
    loadSnapshot: (trialId, snapshotId) => store.getState().loadSnapshot(snapshotId, trialId),
  };
}
