import type { StateCreator, StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import { ownAt } from '../config/path';
import type { InstrumentList } from '../instrument/types';
import { emptyDocument } from './document';
import {
  hydrateSnapshots,
  hydrateTrials,
  rehydrated,
  rehydratedTrial,
  withoutUnreadable,
} from './hydrate';
import { changedInstruments, initialHooks, mergedHooks } from './instrumentHooks';
import { modeSetOf } from './modeSet';
import { ownUndoForReplacement, retireOwnUndo } from './ownUndo';
import { type SnapshotActions, snapshotActions, staleSnapshotsOf } from './snapshotActions';
import { staleTrialsOf } from './staleTrials';
import { type TrialRecordActions, trialRecordActions } from './trialRecordActions';
import type {
  CreateLabStoreOptions,
  InstrumentHooks,
  LabMode,
  LabStoreState,
  SavedSnapshot,
  TrialRecord,
  UnreadableRecord,
} from './types';
import {
  dockingDepartedTrials,
  dockPanel as dockPanelIn,
  type UndockedPanel,
  undockPanel as undockPanelIn,
} from './undock';

/** Every mutation a lab store supports: managing trials, saving and
 *  restoring snapshots, resetting a trial, and setting the color mode. */
export interface LabStoreActions extends SnapshotActions, TrialRecordActions {
  setMode: (mode: LabMode) => void;
  setLabTool: (id: string | null) => void;
  setLayout: (layout: Record<string, unknown>) => void;
  /** Tear a sidebar section out of its trial. Default target is a workspace tile. */
  undockPanel: (trialId: string, sectionId: string, as?: UndockedPanel['as']) => void;
  /** Put one section back, or — with no `sectionId` — every panel the trial owns. */
  dockPanel: (trialId: string, sectionId?: string) => void;
  /** Replace the lab's instruments. Trials and saves of an instrument that is
   *  new or a different object are brought up to date against it in the same
   *  write; every other trial keeps its object. */
  setInstruments: (instruments: InstrumentList) => void;
  /** Delete the record of a trial or snapshot that failed to load. */
  discardUnreadable: (kind: UnreadableRecord['kind'], id: string) => void;
  /** The per-instrument hooks in force now. Read them at use; never keep them. */
  instrumentHooks: () => InstrumentHooks;
}

/** A lab's store: its state and its actions. How each instrument's state is
 *  serialized comes in through `CreateLabStoreOptions.instruments`. */
export type LabStore = StoreApi<LabStoreState & LabStoreActions>;

/** Build a lab store holding `initial`, or an empty lab. It knows nothing
 *  about storage; `openLabStore` reads a stored lab and binds one of these to
 *  it. */
export function createLabStore(options: CreateLabStoreOptions = {}): LabStore {
  let hooks = initialHooks(options);
  const loaded = loadedState(options, hooks);

  const init: StateCreator<LabStoreState & LabStoreActions> = (set, get, api) => ({
    ...loaded,
    activeToolId: null,
    instruments: options.instruments ?? null,

    ...trialRecordActions(set, () => hooks, api),
    ...snapshotActions(set, get, api, () => hooks),

    setMode: (mode) => {
      modeSetOf(api).set = true;
      set({ mode });
    },

    setLabTool: (id) => set({ activeToolId: id }),

    undockPanel: (trialId, sectionId, as) => {
      // A panel belongs to an open trial; a callback held past its trial's close undocks nothing.
      if (!get().trials.some((t) => t.id === trialId)) return;
      set((s) => ({ undockedPanels: undockPanelIn(s.undockedPanels, trialId, sectionId, as) }));
    },

    dockPanel: (trialId, sectionId) => {
      set((s) => ({ undockedPanels: dockPanelIn(s.undockedPanels, trialId, sectionId) }));
    },

    setLayout: (layout) => {
      set({ layout });
    },

    setInstruments: (instruments) => {
      const before = get().instruments;
      if (before === instruments) return;
      const next = mergedHooks(hooks, instruments);
      const changed = changedInstruments(before, instruments);
      if (changed.size === 0) {
        hooks = next;
        set({ instruments });
        return;
      }
      const s = get();
      const stale = staleTrialsOf(api);
      const nextStale = new Map(stale);
      const rebuilt: TrialRecord[] = [];
      const trials = s.trials.map((w) => {
        if (!changed.has(w.instrumentName)) return w;
        // A trial a definition before could not convert still holds the state of the one before that.
        const codec = stale.has(w.id)
          ? stale.get(w.id)
          : ownAt(hooks.serializers, w.instrumentName);
        let failed = false;
        const moved = rehydratedTrial(w, { [w.instrumentName]: codec }, next, () => {
          failed = true;
        });
        if (failed) nextStale.set(w.id, codec);
        else nextStale.delete(w.id);
        const updated = withoutRetiredTool(moved, before, instruments);
        if (failed || !changesUndoRules(w.instrumentName, hooks, next)) return updated;
        const withOwn = ownUndoForReplacement(api, updated);
        if (withOwn !== updated) rebuilt.push(withOwn);
        return withOwn;
      });
      const checkedSnapshots = new Map<SavedSnapshot, boolean>();
      const savedSnapshots = s.savedSnapshots.map((sn) => {
        if (!changed.has(sn.instrumentName)) return sn;
        let failed = false;
        const moved = rehydrated('snapshot', sn, next, () => {
          failed = true;
        });
        checkedSnapshots.set(moved, failed);
        return moved;
      });
      const staleSnapshots = staleSnapshotsOf(api);
      for (const [snapshot, failed] of checkedSnapshots) {
        if (failed) staleSnapshots.add(snapshot);
        else staleSnapshots.delete(snapshot);
      }
      stale.clear();
      for (const [id, codec] of nextStale) stale.set(id, codec);
      hooks = next;
      retireOwnUndo(api, rebuilt);
      set({ instruments, trials, savedSnapshots });
    },

    discardUnreadable: (kind, id) => {
      set((s) => ({ unreadable: withoutUnreadable(s.unreadable, kind, id) }));
    },

    instrumentHooks: () => hooks,
  });
  const store = createStore<LabStoreState & LabStoreActions>()(dockingDepartedTrials(init));
  // A trial that closes takes its stale mark with it; its record is still deleted.
  store.subscribe((s, prev) => {
    const stale = staleTrialsOf(store);
    if (stale.size === 0 || s.trials === prev.trials) return;
    for (const id of stale.keys()) if (!s.trials.some((t) => t.id === id)) stale.delete(id);
  });

  return store;
}

/** The document a store opens on, hydrated, with what failed to load listed. */
function loadedState(
  options: CreateLabStoreOptions,
  hooks: InstrumentHooks,
): Pick<
  LabStoreState,
  SavedSnapshot,
  'trials' | 'savedSnapshots' | 'unreadable' | 'mode' | 'layout' | 'undockedPanels'
> {
  const initial = options.initial ?? emptyDocument(options.initialMode ?? 'auto');
  const unreadable: UnreadableRecord[] = [];
  const failed = (record: UnreadableRecord): void => {
    unreadable.push(record);
  };
  return {
    trials: hydrateTrials(initial.trials, hooks.serializers, hooks, failed),
    savedSnapshots: hydrateSnapshots(initial.saves, hooks, failed),
    unreadable,
    mode: initial.mode,
    layout: initial.layout,
    undockedPanels: initial.undockedPanels,
  };
}

/** `trial` without a tool the old definition's list declared, where the new definition declares no list: its slot
 *  falls back to the definition's `initial`. A tool a new list leaves out was dropped already, by `rehydratedTrial`
 *  from the hooks' `toolIds`; an id neither definition declared stays, as an instrument without `tools` may use its
 *  own. */
function withoutRetiredTool(
  trial: TrialRecord,
  before: InstrumentList | null,
  instruments: InstrumentList,
): TrialRecord {
  const id = trial.activeToolId;
  if (id == null) return trial;
  const declared = (list: InstrumentList | null) =>
    list?.find((i) => i.name === trial.instrumentName)?.tools?.tools;
  if (declared(instruments) || !declared(before)?.some((t) => t.id === id)) return trial;
  const { activeToolId: _dropped, ...rest } = trial;
  return rest;
}

function changesUndoRules(name: string, before: InstrumentHooks, after: InstrumentHooks): boolean {
  const old = ownAt(before.serializers, name);
  const next = ownAt(after.serializers, name);
  return (
    old?.serialize !== next?.serialize ||
    old?.deserialize !== next?.deserialize ||
    ownAt(before.configDefaults, name) !== ownAt(after.configDefaults, name) ||
    ownAt(before.configMigrations, name) !== ownAt(after.configMigrations, name) ||
    ownAt(before.autoPathMigrations ?? {}, name) !== ownAt(after.autoPathMigrations ?? {}, name)
  );
}
