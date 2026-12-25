import type { OwnedRecordCache, RecordCache, RecordChange } from '@weasel-js/storage';
import { serializeTrials } from './helpers';
import { remoteState, stoppedByNewerLab } from './labRecordReads';
import { META_RECORD, storedOrder, trialRecord } from './labRecords';
import {
  nextOrderIn,
  type PersistedState,
  type UnsavedState,
  writeStoreChanges,
  writeUnsaved,
} from './labRecordWrites';
import { ownUndoOf, retireOwnUndo } from './ownUndo';
import { staleTrialsOf } from './staleTrials';
import type { LabStore } from './store';
import type { LabMode, TrialRecord } from './types';
import { onUndoSteps } from './watchTrialHistories';

type LabState = ReturnType<LabStore['getState']>;

export interface BindOptions {
  orders: Map<string, number>;
  /** What the store holds that the records do not: written once, at binding. */
  unsaved?: UnsavedState;
  /** Records written as they were read, ahead of everything else binding writes. */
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

  const writeOne = (trial: TrialRecord): void => {
    // The definition in force cannot read its state: writing it through that serializer would put a record this
    // tab cannot read over a good one.
    if (staleTrialsOf(store).has(trial.id)) return;
    const [serialized] = serializeTrials([trial], hooks().serializers, (id) =>
      ownUndoOf(store, id),
    );
    records.set(trialRecord(trial.id), { ...serialized, order: orderOf.get(trial.id) });
  };
  // A record with no order is placed after every one that has it, so the first order written settles the rest.
  const writeTrial = (trial: TrialRecord): void => {
    writeOne(trial);
    for (const t of store.getState().trials) {
      const stored = records.get(trialRecord(t.id));
      if (stored !== undefined && storedOrder(stored) === undefined) writeOne(t);
    }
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
    retireOwnUndo(store, replaced);
    const stale = staleTrialsOf(store);
    for (const t of replaced) stale.delete(t.id);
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
    // First, so whatever changed since the lab was read replaces it.
    if (records.writable) writeRewrite(records, store.getState().mode, options);
    if (options.since && records.writable) {
      writeStoreChanges(records, store.getState(), options.since, orderOf, writeTrial);
    }
    takeRemote(options.heard ?? []);
    if (options.unsaved && records.writable) {
      writeUnsaved(records, store.getState(), options.unsaved, orderOf, writeTrial);
    }
  } catch (error) {
    unbind();
    throw error;
  }
  return unbind;
}

/** Write `rewrite`, but for a record another writer has changed since, with meta taking the store's `mode`. */
function writeRewrite(
  records: RecordCache,
  mode: LabMode,
  { rewrite = [], heard = [] }: BindOptions,
): void {
  const changed = new Set(heard.map((c) => c.name));
  for (const [name, value] of rewrite) {
    if (changed.has(name)) continue;
    records.set(name, name === META_RECORD ? { ...(value as object), mode } : value);
  }
}
