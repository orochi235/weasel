import { createHistory, type History, type Op } from '@weasel-js/core';
import { createPart } from '@weasel-js/registry';
import { useEffect } from 'react';
import { useStore } from 'zustand/react';
import { ownAt } from '../config/path';
import { holdOwnUndo, restoringOwnUndo } from '../state/ownUndo';
import { latestStamp, restorableTrialHistory } from '../state/savedUndo';
import type { LabStore } from '../state/store';
import { editStamp, seedEditStamp } from '../undo/editStamp';
import type { TrialHistorySource } from './trialHistory';

/** Rebuilds one of the trial's own saved entries, or answers null for an op it does not own. */
export type RebuildTrialOp = (name: string, args: unknown) => Op | null;

/** A trial's own undo history, holding at most `maxDepth` steps. */
export function trialUndoHistory(maxDepth: number, rebuildOp?: RebuildTrialOp): History {
  return createHistory(null, {
    historyLimit: maxDepth,
    now: editStamp,
    ...(rebuildOp ? { rebuildOp } : {}),
  });
}

/** Saved histories already restored into each trial of a store, or set aside for a live one, by trial id: each is
 *  restored once per trial that reads it. Two labs reading one saved object each restore their own. */
const restoredOf = createPart((_store: LabStore) => new Map<string, WeakSet<object>>());

/** Marks `saved` as restored into trial `trialId` of `store`; false where it already was. */
function firstRestore(store: LabStore, trialId: string, saved: object): boolean {
  const byTrial = restoredOf(store);
  let seen = byTrial.get(trialId);
  if (!seen) {
    seen = new WeakSet();
    byTrial.set(trialId, seen);
  }
  if (seen.has(saved)) return false;
  seen.add(saved);
  return true;
}

/** What `restore` answers, or undefined with a warning where the saved history cannot be rebuilt, which leaves the
 *  trial running with none rather than taking it down. */
function restoreOrWarn<T>(trialId: string, restore: () => T): T | undefined {
  try {
    return restore();
  } catch (error) {
    console.warn(
      `[labkit] trial "${trialId}": its saved undo could not be restored; leaving it out`,
      error,
    );
    return undefined;
  }
}

/**
 * Restores the undo history trial `trialId`'s record was read with, once per
 * read: when the lab loads, and when another tab writes the trial. Its entries
 * keep their stamps, and every stamp handed out after is later than theirs.
 */
export function useRestoredHistory(args: {
  store: LabStore;
  trialId: string;
  enabled: boolean;
  maxDepth: number;
  rebuild: RebuildTrialOp;
}): void {
  const { store, trialId, enabled, maxDepth, rebuild } = args;
  const saved = useStore(store, (s) => s.trials.find((t) => t.id === trialId)?.undo?.trial);
  useEffect(() => {
    // Not marked until the trial can take it: an instrument that gains `undo` later still restores it.
    if (!enabled || !saved || !firstRestore(store, trialId, saved)) return;
    const record = store.getState().trials.find((t) => t.id === trialId);
    if (!record || record.history) return;
    const serializer = ownAt(store.getState().instrumentHooks().serializers, record.instrumentName);
    const history = trialUndoHistory(maxDepth, rebuild);
    const data = restoreOrWarn(trialId, () => {
      const decoded = restorableTrialHistory(saved, serializer);
      history.restore(decoded);
      return decoded;
    });
    if (!data) return;
    seedEditStamp(latestStamp(data));
    store.getState().setTrialHistory(trialId, history);
  }, [saved, store, trialId, enabled, maxDepth, rebuild]);
}

/**
 * Holds `source`, the history trial `trialId`'s instrument mounted, as the one
 * its record saves, and restores into it what the record was read with, once
 * per read, or what the history it replaces last saved.
 */
export function useHeldOwnHistory(args: {
  store: LabStore;
  trialId: string;
  source: TrialHistorySource | null;
  rebuild: RebuildTrialOp;
}): void {
  const { store, trialId, source, rebuild } = args;
  const saved = useStore(store, (s) => s.trials.find((t) => t.id === trialId)?.undo?.own);
  useEffect(
    () =>
      source
        ? holdOwnUndo(store, trialId, source, (data) => {
            if (typeof data === 'object' && data !== null)
              restoreOwn(trialId, source, data, rebuild);
          })
        : undefined,
    [store, trialId, source, rebuild],
  );
  useEffect(() => {
    if (!source?.restore || typeof saved !== 'object' || saved === null) return;
    if (!firstRestore(store, trialId, saved)) return;
    restoringOwnUndo(() => restoreOwn(trialId, source, saved, rebuild));
  }, [source, saved, rebuild, trialId, store]);
}

/** Restores `data` into `source`, leaving it empty where that fails part way. */
function restoreOwn(
  trialId: string,
  source: TrialHistorySource,
  data: object,
  rebuild: RebuildTrialOp,
): void {
  const done = restoreOrWarn(trialId, () => {
    source.restore?.(data, rebuild);
    return true;
  });
  if (!done) source.clear?.();
}
