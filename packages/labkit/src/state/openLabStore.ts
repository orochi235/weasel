import type {
  OwnedRecordCache,
  RecordCache,
  RecordChange,
  StorageAdapter,
} from '@weasel-js/storage';
import { type BindOptions, bindLabStore } from './bindLabStore';
import { emptyDocument } from './document';
import { hydrateSnapshots, hydrateTrials } from './hydrate';
import { prepareRecordAdoption, remoteState } from './labRecordReads';
import { labPrefix, trialOrdersIn } from './labRecords';
import { nextOrderIn, type PersistedState } from './labRecordWrites';
import { holdRecords } from './labStorage';
import { type ReadLab, readLab } from './readLab';
import { createLabStore, type LabStore } from './store';
import type { CreateLabStoreOptions, LabMode, UnreadableRecord } from './types';

/** Options for `openLabStore`. `storageKey` names the lab, so two labs on one
 *  origin keep separate records. */
export interface OpenLabStoreOptions extends Omit<CreateLabStoreOptions, 'initial'> {
  storageKey: string;
  storage: StorageAdapter;
}

/** A lab store bound to its records. */
export interface OpenedLabStore {
  store: LabStore;
  /** Every record of the lab, `usePersistedState` values included. */
  records: RecordCache;
  /** Send queued writes and stop hearing other writers. Resolves whether every write landed, as
   *  `RecordCache.close` does: false too for a lab closed before storage could be read, when it holds anything. */
  close(): Promise<boolean>;
}

/**
 * Read a stored lab and return a store bound to it: every change to the store
 * is written as the records it touched, and another writer's records are
 * applied back into the store. A lab stored before records existed is folded
 * forward on the way in.
 *
 * Where storage cannot be read at open, the store starts empty and unbound.
 * When a later read lands, the stored lab is migrated as it would have been at
 * open and merged into whatever was built meanwhile, which is then written.
 */
export async function openLabStore(options: OpenLabStoreOptions): Promise<OpenedLabStore> {
  return openLab(options);
}

/** An opened lab that says when its store holds what is stored. */
export interface OpenedLab extends OpenedLabStore {
  /** Whether it did on opening. False where storage could not be read, whatever has been read since. */
  readonly readAtOpen: boolean;
  /** Resolves once it does, or once merging a late read into it has failed. */
  whenRead(): Promise<void>;
}

/** {@link openLabStore}, for a provider that waits on a late read. */
export async function openLab(options: OpenLabStoreOptions): Promise<OpenedLab> {
  const records = await holdRecords(options.storage, labPrefix(options.storageKey));
  try {
    return await bindOpened(options, records);
  } catch (error) {
    await records.close();
    throw error;
  }
}

async function bindOpened(
  options: OpenLabStoreOptions,
  records: OwnedRecordCache,
): Promise<OpenedLab> {
  let unbind = (): void => {};
  let bound = false;
  let closed = false;
  let modeChanged = false;
  // A late read's fold writes straight to storage, so close waits for it.
  let reading: Promise<ReadLab> | null = null;
  let store: LabStore;
  let merged = Promise.resolve();
  const readAtOpen = records.writable;
  if (readAtOpen) {
    const heard = hearEarly(records);
    try {
      const { doc, orders, rewrite } = await readLab(options, records);
      store = createLabStore({ ...options, initial: doc });
      const binding = { orders, heard: heard(), ...(rewrite ? { rewrite } : {}) };
      unbind = bindLabStore(store, records, binding);
      bound = true;
    } finally {
      heard();
    }
  } else {
    store = createLabStore({ ...options, initial: emptyDocument(options.initialMode ?? 'auto') });
    const stopWatchingMode = store.subscribe((next, prev) => {
      modeChanged ||= next.mode !== prev.mode;
    });
    merged = records
      .whenRead()
      .then(async () => {
        if (closed) return;
        const heard = hearEarly(records);
        try {
          const read = readLab(options, records);
          reading = read;
          const late = await read;
          if (closed) return;
          stopWatchingMode();
          const binding = mergeLate(store, late, records, heard(), modeChanged);
          if (closed) return;
          unbind = bindLabStore(store, records, binding);
          bound = true;
        } finally {
          heard();
        }
      })
      .catch((error: unknown) => {
        console.warn(
          "[labkit] could not merge the lab read late; this lab's trials, snapshots, and layout are not being saved",
          error,
        );
      })
      .finally(stopWatchingMode);
    unbind = stopWatchingMode;
  }
  return {
    store,
    records,
    readAtOpen,
    whenRead: () => merged,
    close: async () => {
      closed = true;
      if (!bound && reading) await reading.catch(() => {});
      unbind();
      const sent = await records.close();
      return sent && (bound || (!modeChanged && !holdsWork(store.getState(), options.initialMode)));
    },
  };
}

/** Whether a lab opened empty on `initialMode` now holds anything its records would keep. */
function holdsWork(state: PersistedState, initialMode: LabMode = 'auto'): boolean {
  return (
    state.trials.length > 0 ||
    state.savedSnapshots.length > 0 ||
    Object.keys(state.layout).length > 0 ||
    Object.keys(state.undockedPanels).length > 0 ||
    state.mode !== initialMode
  );
}

/** Start hearing other writers before the lab is read, so a change heard before the store binds
 *  reaches it. Returns the stop, which hands back every change heard. */
function hearEarly(records: RecordCache): () => RecordChange[] {
  const heard: RecordChange[] = [];
  const off = records.subscribe((changes) => {
    for (const change of changes) if (change.origin === 'remote') heard.push(change);
  });
  return () => {
    off();
    return heard;
  };
}

/**
 * Put a lab read late into the store, by id as another writer's records would
 * land: a stored trial or snapshot replaces one of the same id built while
 * storage was away, and the rest of what was built follows the stored ones.
 * Returns what to bind with, naming what the records do not hold yet.
 */
function mergeLate(
  store: LabStore,
  late: ReadLab,
  records: OwnedRecordCache,
  heard: readonly RecordChange[],
  modeChanged: boolean,
): BindOptions {
  const { doc, orders, hasStoredMode } = late;
  const away = store.getState();
  const hooks = away.instrumentHooks();
  const storedTrials = new Set(doc.trials.map((t) => t.id));
  const storedSaves = new Set(doc.saves.map((s) => s.id));
  const builtTrials = away.trials.filter((t) => !storedTrials.has(t.id));
  const builtSaves = away.savedSnapshots.filter((s) => !storedSaves.has(s.id));
  const unreadable: UnreadableRecord[] = [];
  const failed = (record: UnreadableRecord): void => {
    unreadable.push(record);
  };
  const stored = hydrateTrials(doc.trials, hooks.serializers, hooks, failed);
  const merged: Partial<PersistedState> = {
    trials: [...stored, ...builtTrials],
    savedSnapshots: [...hydrateSnapshots(doc.saves, hooks, failed), ...builtSaves],
    unreadable,
    layout: { ...away.layout, ...doc.layout },
    undockedPanels: { ...away.undockedPanels, ...doc.undockedPanels },
    ...(hasStoredMode && !modeChanged ? { mode: doc.mode } : {}),
  };
  if (heard.length && builtTrials.length) {
    for (const [id, order] of trialOrdersIn(records.entries('trial:'))) orders.set(id, order);
  }
  for (const trial of builtTrials) {
    if (!orders.has(trial.id)) orders.set(trial.id, nextOrderIn(orders));
  }
  const remote = heard.length
    ? remoteState({ ...away, ...merged }, () => hooks, records, heard, orders)
    : {};
  const { patch } = prepareRecordAdoption(store, {
    ...merged,
    ...remote,
    ...(modeChanged ? { mode: away.mode } : {}),
  });
  const since = { ...away, ...patch };
  store.setState(patch);
  const liveTrials = new Set(since.trials);
  const liveSaves = new Set(since.savedSnapshots);
  return {
    orders,
    heard,
    since,
    ...(late.rewrite ? { rewrite: late.rewrite } : {}),
    unsaved: {
      trials: builtTrials.filter((t) => liveTrials.has(t)).map((t) => t.id),
      saves: builtSaves.filter((s) => liveSaves.has(s)).map((s) => s.id),
      layout: remote.layout === undefined && Object.keys(away.layout).length > 0,
      undock: remote.undockedPanels === undefined && Object.keys(away.undockedPanels).length > 0,
      mode: modeChanged || (remote.mode === undefined && !hasStoredMode && away.mode !== doc.mode),
    },
  };
}
