import type { OwnedRecordCache, RecordCache, RecordChange } from '@weasel-js/storage';
import { serializeTrials } from './helpers';
import { remoteState, stoppedByNewerLab } from './labRecordReads';
import { META_RECORD, trialRecord } from './labRecords';
import {
  nextOrderIn,
  type PersistedState,
  type UnsavedState,
  writeStoreChanges,
  writeUnsaved,
} from './labRecordWrites';
import { clearOwnUndo, ownUndoOf } from './ownUndo';
import type { LabStore } from './store';
import type { TrialRecord } from './types';
import { onUndoSteps } from './watchTrialHistories';

type LabState = ReturnType<LabStore['getState']>;

export interface BindOptions {
  orders: Map<string, number>;
  /** What the store holds that the records do not: written once, at binding. */
  unsaved?: UnsavedState;
  /** Records written as they are at binding, ahead of `unsaved`. */
  rewrite?: [string, unknown][];
  /** Other writers' changes the records took before binding, applied to the store at binding. */
  heard?: readonly RecordChange[];
  /** What the store was set to before binding: whatever changed since, its subscribers' edits, is written at
   *  binding. */
  since?: PersistedState;
}

/** Keep `store` and `records` in step, both ways. Returns the unbinding. */
export function bindLabStore(
  store: LabStore,
  records: RecordCache,
  options: BindOptions,
): () => void {
  const orderOf = new Map(options.orders);
  const hooks = () => store.getState().instrumentHooks();
  // While another tab's records apply: the state they replace, and the trials they replaced. Only the
  // notification of that one change is theirs; an edit a subscriber makes in answer is this tab's.
  let remote: { prev: LabState; trials: ReadonlySet<TrialRecord> } | null = null;

  const writeTrial = (trial: TrialRecord): void => {
    const [serialized] = serializeTrials([trial], hooks().serializers, (id) =>
      ownUndoOf(store, id),
    );
    records.set(trialRecord(trial.id), { ...serialized, order: orderOf.get(trial.id) });
  };
  // Once the records stop writing for good, nothing more is put in them: it could never be sent.
  const offSteps = onUndoSteps(store, (trial) => {
    if (records.writable && !remote?.trials.has(trial)) writeTrial(trial);
  });

  const offStore = store.subscribe((state, prev) => {
    if (records.writable && prev !== remote?.prev) {
      writeStoreChanges(records, state, prev, orderOf, writeTrial);
    }
  });

  const takeRemote = (heard: readonly RecordChange[]): void => {
    if (heard.length === 0) return;
    const prev = store.getState();
    const next = remoteState(prev, hooks, records, heard, orderOf);
    const kept = new Set(prev.trials);
    const replaced = next.trials?.filter((t) => !kept.has(t)) ?? [];
    for (const t of replaced) {
      if (t.undo?.own === undefined) clearOwnUndo(store, t.id);
    }
    const outer = remote;
    remote = { prev, trials: new Set(replaced) };
    try {
      store.setState(next);
    } finally {
      remote = outer;
    }
  };
  const offRecords = records.subscribe((changes) =>
    takeRemote(changes.filter((c) => c.origin === 'remote')),
  );

  // The meta of a newer labkit, heard while this tab's own meta write is queued, is never applied.
  const offOverruled =
    'onOverruled' in records
      ? (records as OwnedRecordCache).onOverruled((changes) => {
          for (const [name, value] of changes) {
            if (name === META_RECORD) stoppedByNewerLab(records, value);
          }
        })
      : () => {};

  const unbind = (): void => {
    offStore();
    offRecords();
    offOverruled();
    offSteps();
  };
  try {
    // A trial built before binding takes its place after the stored ones, before anything writes it.
    for (const id of options.unsaved?.trials ?? []) orderOf.set(id, nextOrderIn(orderOf));
    if (options.since && records.writable) {
      writeStoreChanges(records, store.getState(), options.since, orderOf, writeTrial);
    }
    takeRemote(options.heard ?? []);
    if (records.writable) writeAtBinding(records, store.getState(), options, orderOf, writeTrial);
  } catch (error) {
    unbind();
    throw error;
  }
  return unbind;
}

/** Write what binding owes the records: `rewrite`, but for a record another writer has changed since and with
 *  meta taking the store's mode, then `unsaved`. */
function writeAtBinding(
  records: RecordCache,
  state: LabState,
  options: BindOptions,
  orderOf: Map<string, number>,
  writeTrial: (trial: TrialRecord) => void,
): void {
  const heard = new Set(options.heard?.map((c) => c.name));
  for (const [name, value] of options.rewrite ?? []) {
    if (heard.has(name)) continue;
    records.set(name, name === META_RECORD ? { ...(value as object), mode: state.mode } : value);
  }
  if (options.unsaved) writeUnsaved(records, state, options.unsaved, orderOf, writeTrial);
}
