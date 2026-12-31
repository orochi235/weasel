import { createEmitter, type Emitter } from '@weasel-js/registry';
import { cloneEqualNow } from '@weasel-js/storage';
import type { TrialHistorySource } from '../trial/trialHistory';
import type { LabStore } from './store';
import { onTrialRestart } from './trialRestarts';
import type { TrialRecord } from './types';

interface Held {
  /** The history each trial's instrument has mounted now. */
  sources: Map<string, TrialHistorySource>;
  /** What each trial's last unmounted history saved, until another mounts, the trial restarts
   *  its undo or it closes, with the stop of the listeners that drop it. */
  parked: Map<string, { data: unknown; from: TrialHistorySource; off: () => void }>;
  /** The history of a replaced state, and what takes its place until the source is ready again. */
  retired: Map<string, { source: TrialHistorySource; save: 'record' | 'none' }>;
  steps: Emitter<[trialId: string]>;
}

const byStore = new WeakMap<object, Held>();
let restoring = 0;
let loading = 0;

function held(store: object): Held {
  const known = byStore.get(store);
  if (known) return known;
  const fresh: Held = {
    sources: new Map(),
    parked: new Map(),
    retired: new Map(),
    steps: createEmitter(),
  };
  byStore.set(store, fresh);
  return fresh;
}

function unpark(h: Held, trialId: string): void {
  h.parked.get(trialId)?.off();
  h.parked.delete(trialId);
}

/** What a source's subscribers hear that its saved form could change on: a
 *  scene notifies on every frame of a drag, which moves no step. */
function stepKey(source: TrialHistorySource): string | number {
  const version = source.getVersion?.();
  if (version !== undefined) return version;
  return `${source.canUndo()}:${source.canRedo()}:${source.undoStamp?.()}:${source.redoStamp?.()}:${source.undoId?.()}:${source.redoId?.()}`;
}

/** Tells, at each notification, whether `source` stepped since the last. A source with stamps steps when they or
 *  what it can do change, which is cheap enough for a notification on every frame of a drag. One without stamps
 *  that can be saved has only its saved form to tell a second step from the first, so it is serialized and compared
 *  with a copy of the last. */
function stepWatch(source: TrialHistorySource): () => boolean {
  const byForm = (key: string | number) =>
    typeof key !== 'number' &&
    source.serialize !== undefined &&
    source.undoStamp === undefined &&
    source.redoStamp === undefined;
  const formOf = (): unknown => {
    try {
      return structuredClone(source.serialize?.());
    } catch {
      // A form it cannot give is never the one before.
      return Symbol('unsaved');
    }
  };
  let key = stepKey(source);
  let form = byForm(key) ? formOf() : undefined;
  return () => {
    const nextKey = stepKey(source);
    const nextForm = byForm(nextKey) ? formOf() : undefined;
    const stepped = nextKey !== key || !cloneEqualNow(nextForm, form);
    key = nextKey;
    form = nextForm;
    return stepped;
  };
}

/**
 * Holds `source` as the history trial `trialId` of `store` saves for its
 * instrument, and tells `onOwnUndoStep`'s listeners each time it steps.
 * Returns the release, which keeps what it saved last for the next save while
 * the trial stays open. A source held while another's saved form is kept takes
 * that form through `adopt`, so a history mounted again carries on from the
 * last rather than saving over it empty.
 */
export function holdOwnUndo(
  store: LabStore,
  trialId: string,
  source: TrialHistorySource,
  adopt?: (data: unknown) => void,
): () => void {
  const h = held(store);
  const parked = h.parked.get(trialId);
  h.sources.set(trialId, source);
  h.retired.delete(trialId);
  unpark(h, trialId);
  if (adopt && parked && parked.from !== source && parked.data !== undefined) {
    restoringOwnUndo(() => adopt(parked.data));
  }
  const stepped = stepWatch(source);
  // A load moved the history, and nothing has restored it since.
  let owed = false;
  const off = source.subscribe(() => {
    if (h.sources.get(trialId) !== source) return;
    if (restoring > 0) {
      owed = false;
      // What was restored or cleared into it is saved already, and holds no step of a replaced state.
      if (h.retired.get(trialId)?.source === source) h.retired.delete(trialId);
    }
    // Under a restore the baseline still moves, so the step after it is told from what was restored.
    if (!stepped() || restoring > 0) return;
    if (loading === 0) {
      if (h.retired.get(trialId)?.save === 'record') {
        // One that could be neither restored nor cleared still holds steps of the replaced state.
        if (source.restore || source.clear) h.retired.delete(trialId);
        else h.retired.set(trialId, { source, save: 'none' });
      }
      h.steps.emit(trialId);
      return;
    }
    if (owed) return;
    owed = true;
    queueMicrotask(() => {
      if (owed && h.sources.get(trialId) === source) h.steps.emit(trialId);
      owed = false;
    });
  });
  return () => {
    off();
    owed = false;
    if (h.sources.get(trialId) !== source) return;
    h.sources.delete(trialId);
    const retired = h.retired.get(trialId);
    h.retired.delete(trialId);
    if (retired?.save === 'record') return;
    if (!source.serialize || !store.getState().trials.some((t) => t.id === trialId)) return;
    // Serialized before anything is subscribed, so a serializer that throws leaves no listener behind.
    const data = retired ? undefined : source.serialize();
    const offRestart = onTrialRestart(store, trialId, () => unpark(h, trialId));
    const offClose = store.subscribe((s) => {
      if (!s.trials.some((t) => t.id === trialId)) unpark(h, trialId);
    });
    h.parked.set(trialId, {
      data,
      from: source,
      off: () => {
        offRestart();
        offClose();
      },
    });
  };
}

/**
 * Run `restart`, which sets trial `trialId`'s new state in `store` and announces that its undo starts afresh,
 * saving none of the instrument history the trial held: its steps are of the state the restart replaced. Call it
 * only once the new state is computed, so a replacement that throws leaves the history as it was. The history last
 * unmounted is forgotten. One mounted now saves nothing through the write and the announcement; afterwards one with
 * `clear` is emptied and saves again, and one without goes on saving nothing until another history is held
 * for the trial or a saved one is restored into it.
 */
export function restartingOwnUndo(store: object, trialId: string, restart: () => void): void {
  const h = held(store);
  unpark(h, trialId);
  const source = h.sources.get(trialId);
  if (source) h.retired.set(trialId, { source, save: 'none' });
  try {
    restart();
  } finally {
    // The trial's restart listeners clear it too; this empties it where none is listening, and tells no one.
    if (source?.clear && h.retired.get(trialId)?.source === source) {
      restoringOwnUndo(() => source.clear?.());
      h.retired.delete(trialId);
    }
  }
}

/** A replacement can rebuild a source only from a form that its restore accepts. */
export function ownUndoForReplacement(store: object, trial: TrialRecord): TrialRecord {
  const h = byStore.get(store);
  if (!h?.sources.has(trial.id) && !h?.parked.has(trial.id)) return trial;
  const source = h.sources.get(trial.id);
  const { own: _previous, ...undo } = trial.undo ?? {};
  try {
    const data = !source || source.restore ? ownUndoOf(store, trial.id)?.data : undefined;
    if (typeof data === 'object' && data !== null)
      return { ...trial, undo: { ...undo, own: structuredClone(data) } };
  } catch (error) {
    console.warn(
      `[labkit] trial "${trial.id}": its instrument undo could not be carried forward; leaving it out`,
      error,
    );
  }
  return { ...trial, undo };
}

/** Retire the instrument history of each trial in `replaced`, trials read from records that take the place of ones
 *  `store` holds, before the store is set to them. The parked history goes, since the record says what is saved. The
 *  mounted one is cleared, without telling the listeners, where the record saves none or it has no `restore`; otherwise
 *  the saved one is restored into it once the store holds it. What the record saves is kept until the next step. */
export function retireOwnUndo(store: object, replaced: readonly TrialRecord[]): void {
  const h = byStore.get(store);
  if (!h) return;
  for (const { id, undo } of replaced) {
    unpark(h, id);
    const source = h.sources.get(id);
    if (!source) continue;
    const recorded = undo?.own !== undefined;
    h.retired.set(id, { source, save: recorded ? 'record' : 'none' });
    if ((recorded && source.restore) || !source.clear) continue;
    restoringOwnUndo(() => source.clear?.());
    // Hearing itself cleared ends the retirement, but what the record saves still stands until the next step.
    if (recorded) h.retired.set(id, { source, save: 'record' });
    else h.retired.delete(id);
  }
}

/** What trial `trialId` saves of its instrument's history: `{ data }` from a
 *  history held for it now or last, `data` undefined where that history
 *  cannot be saved; undefined where none has been held. */
export function ownUndoOf(store: object, trialId: string): { data: unknown } | undefined {
  const h = byStore.get(store);
  const source = h?.sources.get(trialId);
  if (source) {
    const retired = h?.retired.get(trialId);
    if (retired?.save === 'record') return undefined;
    return { data: retired ? undefined : source.serialize?.() };
  }
  const parked = h?.parked.get(trialId);
  return parked && { data: parked.data };
}

/** Hear each time a history held for one of `store`'s trials steps. Returns the stop. */
export function onOwnUndoStep(store: object, listener: (trialId: string) => void): () => void {
  return held(store).steps.subscribe(listener);
}

/** Run `load`, which empties a history as it replaces the state under it, telling the listeners once this task ends
 *  and only if no {@link restoringOwnUndo} has followed: until then the history saved with that state is on its way,
 *  and a save would write the emptied one over it. */
export function loadingOwnUndo(load: () => void): void {
  loading += 1;
  try {
    load();
  } finally {
    loading -= 1;
  }
}

/** Run `restore` without telling the listeners: what it restores is already saved. */
export function restoringOwnUndo(restore: () => void): void {
  restoring += 1;
  try {
    restore();
  } finally {
    restoring -= 1;
  }
}
