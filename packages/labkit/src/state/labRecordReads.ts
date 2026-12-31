import { isPlainObject } from '@weasel-js/registry';
import type { OwnedRecordCache, RecordCache, RecordChange } from '@weasel-js/storage';
import { isColorModePreference } from '@weasel-js/theme';
import { CURRENT_DOCUMENT_VERSION } from './document';
import { hydrateSnapshots, hydrateTrials, withoutUnreadable } from './hydrate';
import {
  compareSnapshotOrder,
  compareTrialOrder,
  type LabMeta,
  META_RECORD,
  parseRecordName,
  trialOrdersIn,
} from './labRecords';
import type { PersistedState } from './labRecordWrites';
import { retireOwnUndo } from './ownUndo';
import { staleTrialsOf } from './staleTrials';
import type { LabStore } from './store';
import { forgetTrialRestarts } from './trialRestarts';
import type {
  InstrumentHooks,
  SavedSnapshot,
  SerializedTrial,
  TrialRecord,
  UnreadableRecord,
} from './types';
import { undockedPanelsOf, withDepartedPanelsDocked } from './undock';

/**
 * `trials` with the record another tab wrote for trial `id`: replaced, added, or gone. The trial
 * hydrates with that tab's undo, which describes the state it wrote.
 */
function remoteTrial(
  hooks: InstrumentHooks,
  trials: TrialRecord[],
  id: string,
  value: unknown,
  orderOf: Map<string, number>,
  failed: (u: UnreadableRecord) => void,
): TrialRecord[] {
  if (!isPlainObject(value)) {
    orderOf.delete(id);
    return trials.filter((t) => t.id !== id);
  }
  const { order: _order, ...rest } = value as SerializedTrial & { order?: unknown };
  const [replacement] = hydrateTrials([{ ...rest, id }], hooks.serializers, hooks, failed);
  // Kept, the stale trial's next edit would write over a record this tab cannot read.
  if (!replacement) return trials.filter((t) => t.id !== id);
  return trials.some((t) => t.id === id)
    ? trials.map((t) => (t.id === id ? replacement : t))
    : [...trials, replacement];
}

/** `saves` with the record another tab wrote for snapshot `id`: replaced, added, or gone. */
function remoteSnapshot(
  hooks: InstrumentHooks,
  saves: SavedSnapshot[],
  id: string,
  value: unknown,
  failed: (u: UnreadableRecord) => void,
): SavedSnapshot[] {
  if (!isPlainObject(value)) return saves.filter((s) => s.id !== id);
  const [snapshot] = hydrateSnapshots([{ ...value, id } as SavedSnapshot], hooks, failed);
  // As for a trial: kept, the stale snapshot would be listed beside its unreadable record and
  // written back over it.
  if (!snapshot) return saves.filter((s) => s.id !== id);
  return saves.some((s) => s.id === id)
    ? saves.map((s) => (s.id === id ? snapshot : s))
    : [...saves, snapshot];
}

/** Whether `value`, a meta record another tab wrote, is from a newer labkit; stops `records` writing when it is.
 *  Asked of every meta heard, applied or overruled by a write of this tab's still queued. */
export function stoppedByNewerLab(records: RecordCache, value: unknown): boolean {
  const meta = value as Partial<LabMeta> | undefined;
  if (typeof meta?.version !== 'number' || meta.version <= CURRENT_DOCUMENT_VERSION) return false;
  if (!records.writable) return true;
  console.warn('[labkit] another tab wrote this lab with a newer labkit; no longer persisting');
  if ('stopWriting' in records) (records as OwnedRecordCache).stopWriting();
  return true;
}

/** A newer labkit's records may not read under this one's hooks. */
export function acceptsRemote(records: RecordCache, changes: readonly RecordChange[]): boolean {
  return (
    records.writable &&
    !changes.some((c) => c.name === META_RECORD && stoppedByNewerLab(records, c.value))
  );
}

export function modeOfMeta(value: unknown): PersistedState['mode'] | undefined {
  const meta = value as Partial<LabMeta> | undefined;
  return isColorModePreference(meta?.mode) ? meta.mode : undefined;
}

/** `current` with the records other tabs wrote: what the store is set to so it holds them. */
export function remoteState(
  current: PersistedState,
  hooks: () => InstrumentHooks,
  records: RecordCache,
  remote: readonly RecordChange[],
  orderOf: Map<string, number>,
): Partial<PersistedState> {
  if (!acceptsRemote(records, remote)) return {};
  let trials = current.trials;
  let saves = current.savedSnapshots;
  let unreadable = current.unreadable;
  const failed = (u: UnreadableRecord): void => {
    unreadable = [...unreadable, u];
  };
  const patch: Partial<Pick<PersistedState, 'layout' | 'undockedPanels' | 'mode'>> = {};

  for (const { name, value } of remote) {
    const parsed = parseRecordName(name);
    if (!parsed) continue;
    switch (parsed.kind) {
      case 'trial':
        unreadable = withoutUnreadable(unreadable, 'trial', parsed.id);
        trials = remoteTrial(hooks(), trials, parsed.id, value, orderOf, failed);
        break;
      case 'save':
        unreadable = withoutUnreadable(unreadable, 'snapshot', parsed.id);
        saves = remoteSnapshot(hooks(), saves, parsed.id, value, failed);
        break;
      case 'layout':
        patch.layout = isPlainObject(value) ? value : {};
        break;
      case 'undock':
        patch.undockedPanels = undockedPanelsOf(value);
        break;
      case 'meta': {
        const mode = modeOfMeta(value);
        if (mode !== undefined) patch.mode = mode;
        break;
      }
    }
  }

  if (trials !== current.trials) {
    // As a reload would place them. A trial with no record yet keeps the place it has.
    for (const [id, order] of trialOrdersIn(records.entries('trial:'))) orderOf.set(id, order);
    trials = [...trials].sort((a, b) =>
      compareTrialOrder(
        { trial: a, order: orderOf.get(a.id) ?? 0 },
        { trial: b, order: orderOf.get(b.id) ?? 0 },
      ),
    );
  }
  return { ...patch, trials, savedSnapshots: saves, unreadable };
}

/** Normalize adopted records before the store publishes them to its subscribers. */
export function prepareRecordAdoption(store: LabStore, next: Partial<PersistedState>) {
  const previous = store.getState();
  const held = new Set(previous.trials);
  const replaced = next.trials?.filter((trial) => !held.has(trial)) ?? [];
  retireOwnUndo(store, replaced);
  if (next.trials && next.trials !== previous.trials) {
    const staying = new Set(next.trials.map((trial) => trial.id));
    for (const { id } of previous.trials) if (!staying.has(id)) forgetTrialRestarts(store, id);
  }
  const stale = staleTrialsOf(store);
  for (const trial of replaced) stale.delete(trial.id);

  const snapshots = next.savedSnapshots;
  const ordered =
    snapshots && snapshots !== previous.savedSnapshots
      ? { ...next, savedSnapshots: [...snapshots].sort(compareSnapshotOrder) }
      : next;
  return { patch: withDepartedPanelsDocked(previous, ordered), replaced };
}
