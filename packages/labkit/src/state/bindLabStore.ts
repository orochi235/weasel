import { isPlainObject } from '@weasel-js/registry';
import type { OwnedRecordCache, RecordCache, RecordChange } from '@weasel-js/storage';
import { CURRENT_DOCUMENT_VERSION } from './document';
import { serializeTrials } from './helpers';
import {
  acceptsRemote,
  modeOfMeta,
  prepareRecordAdoption,
  remoteState,
  stoppedByNewerLab,
} from './labRecordReads';
import { META_RECORD, storedOrder, trialRecord } from './labRecords';
import {
  nextOrderIn,
  type PersistedState,
  type UnsavedState,
  writeStoreChanges,
  writeTrialOrder,
  writeUnsaved,
} from './labRecordWrites';
import { ownUndoOf } from './ownUndo';
import { staleTrialsOf } from './staleTrials';
import type { LabStore } from './store';
import type { LabMode, TrialRecord } from './types';
import { onUndoSteps } from './watchTrialHistories';

export interface BindOptions {
  orders: Map<string, number>;
  /** What the store holds that the records do not: written once, at binding. */
  unsaved?: UnsavedState;
  /** Records written as they were read, ahead of everything else binding writes. */
  rewrite?: [string, unknown][];
  /** Changes heard during the read. The late path has already applied them before publishing `since`. */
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
  const writeTrial = trialWriter(store, records, orderOf);
  let written = options.since ?? store.getState();
  let writing = true;
  let adopting: ReadonlySet<TrialRecord> | undefined;
  const steps = new Set<TrialRecord>();
  const remote: RecordChange[][] = [];

  const applyRemote = (heard: readonly RecordChange[], previous: PersistedState): void => {
    const next = remoteState(previous, store.getState().instrumentHooks, records, heard, orderOf);
    if (!records.writable) return;
    const { patch, replaced } = prepareRecordAdoption(store, next);
    written = { ...previous, ...patch };
    adopting = new Set(replaced);
    try {
      store.setState(patch);
    } finally {
      adopting = undefined;
    }
  };

  const sync = (): void => {
    if (writing) return;
    writing = true;
    try {
      while (records.writable) {
        const current = store.getState();
        if (current !== written) {
          const previous = written;
          written = current;
          writeStoreChanges(records, current, previous, orderOf, writeTrial);
          continue;
        }
        const stepped = steps.values().next().value;
        if (stepped) {
          steps.delete(stepped);
          if (current.trials.includes(stepped)) writeTrial(stepped);
          continue;
        }
        const heard = remote.shift();
        if (!heard) break;
        applyRemote(heard, current);
      }
    } finally {
      writing = false;
    }
  };

  const offSteps = onUndoSteps(store, (trial) => {
    if (!records.writable || adopting?.has(trial)) return;
    steps.add(trial);
    sync();
  });
  const offStore = store.subscribe(sync);
  const takeRemote = (heard: RecordChange[]): void => {
    if (heard.length === 0 || !acceptsRemote(records, heard)) return;
    remote.push(heard);
    sync();
  };
  const offRecords = records.subscribe((changes) =>
    takeRemote(changes.filter((change) => change.origin === 'remote')),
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
    for (const id of options.unsaved?.trials ?? []) {
      if (!orderOf.has(id)) orderOf.set(id, nextOrderIn(orderOf));
    }
    // First, so whatever changed since the lab was read replaces it.
    if (acceptsRemote(records, options.heard ?? []))
      writeRewrite(records, store.getState().mode, options);
    writing = false;
    sync();
    if (!options.since) takeRemote([...(options.heard ?? [])]);
    if (options.unsaved && records.writable) {
      writing = true;
      writeUnsaved(records, store.getState(), options.unsaved, orderOf, writeTrial);
      writing = false;
      sync();
    }
  } catch (error) {
    unbind();
    throw error;
  }
  return unbind;
}

function trialWriter(store: LabStore, records: RecordCache, orderOf: ReadonlyMap<string, number>) {
  const writeOne = (trial: TrialRecord): void => {
    // The definition in force cannot read its state: writing it through that serializer would put a record this
    // tab cannot read over a good one.
    const order = orderOf.get(trial.id);
    if (staleTrialsOf(store).has(trial.id)) {
      if (order !== undefined) writeTrialOrder(records, trial.id, order);
      return;
    }
    const [serialized] = serializeTrials(
      [trial],
      store.getState().instrumentHooks().serializers,
      (id) => ownUndoOf(store, id),
    );
    records.set(trialRecord(trial.id), { ...serialized, order });
  };
  // A record with no order is placed after every one that has it, so the first order written settles the rest.
  return (trial: TrialRecord): void => {
    writeOne(trial);
    for (const t of store.getState().trials) {
      const order = orderOf.get(t.id);
      if (order !== undefined && storedOrder(records.get(trialRecord(t.id))) === undefined) {
        writeTrialOrder(records, t.id, order);
      }
    }
  };
}

/** Retain records heard during the read, but still stamp an older writer's meta with the migrated version. */
function writeRewrite(
  records: RecordCache,
  mode: LabMode,
  { rewrite = [], heard = [] }: BindOptions,
): void {
  const changed = new Map(heard.map((change) => [change.name, change.value]));
  for (const [name, value] of rewrite) {
    if (name !== META_RECORD) {
      if (!changed.has(name)) records.set(name, value);
      continue;
    }
    const incoming = changed.get(name);
    if (changed.has(name) && !isOlderMeta(incoming)) continue;
    records.set(name, { version: CURRENT_DOCUMENT_VERSION, mode: modeOfMeta(incoming) ?? mode });
  }
}

function isOlderMeta(value: unknown): boolean {
  return (
    isPlainObject(value) &&
    typeof value.version === 'number' &&
    value.version < CURRENT_DOCUMENT_VERSION
  );
}
