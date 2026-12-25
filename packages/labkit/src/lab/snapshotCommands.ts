import {
  type ClockRegistry,
  clockPosition,
  holdPosition,
  type PlayheadHold,
} from '@weasel-js/clock';
import { freshId } from '@weasel-js/registry';
import { useEffect, useState } from 'react';
import { createTrialClock, declaredClock } from '../clock/trialClock';
import type { InstrumentList } from '../instrument/types';
import type { LabStore } from '../state/store';
import type { LabCommands } from './LabContext';

/**
 * A lab's snapshot save and load, which also carry a trial's own clock: a save
 * records where the clock stands now, and a load holds it at the saved
 * `elapsed`, in the pass it stood in.
 * `holds` keeps each trial's load hold, released by the next load or once
 * the trial is gone ({@link useLoadHolds}).
 */
export function snapshotCommands(
  store: LabStore,
  clocks: ClockRegistry,
  instruments: InstrumentList,
  holds: Map<string, PlayheadHold>,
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
      const trial = current.trials.find((w) => w.id === trialId);
      const instrument = instruments.find((i) => i.name === trial?.instrumentName);
      // The record lags a playing clock, and holds nothing for one never moved.
      if (handle && trial && instrument) {
        const spec = declaredClock(instrument, trial.config, trialId);
        current.updateTrialClock(
          trialId,
          clockPosition(handle.clock, spec?.duration, spec?.origin, spec?.loop),
        );
      }
      store.getState().saveSnapshot(trialId, name ?? fallback);
    },
    loadSnapshot: (trialId, snapshotId) => {
      const before = store.getState().trials.find((w) => w.id === trialId);
      store.getState().loadSnapshot(snapshotId, trialId);
      const after = store.getState().trials.find((w) => w.id === trialId);
      const handle = ownClock(trialId);
      if (after === before || !after) return;
      holds.get(trialId)?.release();
      holds.delete(trialId);
      const saved = store.getState().savedSnapshots.find((s) => s.id === snapshotId)?.clock;
      const instrument = instruments.find((i) => i.name === after.instrumentName);
      // A snapshot saved with no clock restores none, so a clock there now goes back to where its
      // declaration opens rather than keeping where it stood.
      const position =
        saved ?? (handle && instrument && openingOf(instrument, after.config, trialId));
      if (position && handle) holds.set(trialId, holdPosition(handle, position));
    },
  };
}

/** Where a clock declared by `instrument` under `config` opens, or null for one declaring none. */
function openingOf(instrument: InstrumentList[number], config: unknown, trialId: string) {
  const spec = declaredClock(instrument, config, trialId);
  if (!spec) return null;
  const { clock } = createTrialClock({ ...spec, mix: undefined });
  return clockPosition(clock, spec.duration, spec.origin, spec.loop);
}

/** The load holds `snapshotCommands` keeps, each released and dropped once
 *  its trial leaves `store`, and all of them on unmount. */
export function useLoadHolds(store: LabStore): Map<string, PlayheadHold> {
  const [holds] = useState(() => new Map<string, PlayheadHold>());
  useEffect(() => {
    const off = store.subscribe(() => {
      if (holds.size > 0) pruneLoadHolds(holds, new Set(store.getState().trials.map((w) => w.id)));
    });
    return () => {
      off();
      pruneLoadHolds(holds, new Set());
    };
  }, [store, holds]);
  return holds;
}

function pruneLoadHolds(holds: Map<string, PlayheadHold>, live: ReadonlySet<string>): void {
  for (const [id, hold] of holds) {
    if (live.has(id)) continue;
    hold.release();
    holds.delete(id);
  }
}
