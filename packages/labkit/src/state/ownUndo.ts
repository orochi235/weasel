import { createEmitter, type Emitter } from '@weasel-js/registry';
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
  steps: Emitter<[trialId: string]>;
}

const byStore = new WeakMap<object, Held>();
let restoring = 0;
let loading = 0;

function held(store: object): Held {
  const known = byStore.get(store);
  if (known) return known;
  const fresh: Held = { sources: new Map(), parked: new Map(), steps: createEmitter() };
  byStore.set(store, fresh);
  return fresh;
}

function unpark(h: Held, trialId: string): void {
  h.parked.get(trialId)?.off();
  h.parked.delete(trialId);
}

/** What a source's subscribers hear that its saved form could change on: a
 *  scene notifies on every frame of a drag, which moves no step. */
function stepKey(source: TrialHistorySource): string {
  return `${source.canUndo()}:${source.canRedo()}:${source.undoStamp?.()}:${source.redoStamp?.()}`;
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
  unpark(h, trialId);
  if (adopt && parked && parked.from !== source && parked.data !== undefined) {
    restoringOwnUndo(() => adopt(parked.data));
  }
  let key = stepKey(source);
  // A load moved the history, and nothing has restored it since.
  let owed = false;
  const off = source.subscribe(() => {
    if (restoring > 0) owed = false;
    const next = stepKey(source);
    if (next === key) return;
    key = next;
    if (restoring > 0) return;
    if (loading === 0) {
      h.steps.emit(trialId);
      return;
    }
    if (owed) return;
    owed = true;
    queueMicrotask(() => {
      if (owed) h.steps.emit(trialId);
      owed = false;
    });
  });
  return () => {
    off();
    owed = false;
    if (h.sources.get(trialId) !== source) return;
    h.sources.delete(trialId);
    if (!source.serialize || !store.getState().trials.some((t) => t.id === trialId)) return;
    // Serialized before anything is subscribed, so a serializer that throws leaves no listener behind.
    const data = source.serialize();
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

/** Forget what trial `trialId`'s last unmounted history saved, as its undo starts afresh. Called before the
 *  store holds the trial's new state, so no write of it carries the history it replaces. */
export function dropParkedOwnUndo(store: object, trialId: string): void {
  const h = byStore.get(store);
  if (h) unpark(h, trialId);
}

/** Retire the instrument history of each trial in `replaced`, trials read from records that take the place of ones
 *  `store` holds, before the store is set to them. The parked history goes, since the record says what is saved. The
 *  mounted one is cleared, without telling the listeners, where the record saves none; one it saves is restored into
 *  the mounted history once the store holds it. */
export function retireOwnUndo(store: object, replaced: readonly TrialRecord[]): void {
  const h = byStore.get(store);
  if (!h) return;
  for (const { id, undo } of replaced) {
    unpark(h, id);
    const source = h.sources.get(id);
    if (undo?.own === undefined && source?.clear) restoringOwnUndo(() => source.clear?.());
  }
}

/** What trial `trialId` saves of its instrument's history: `{ data }` from a
 *  history held for it now or last, `data` undefined where that history
 *  cannot be saved; undefined where none has been held. */
export function ownUndoOf(store: object, trialId: string): { data: unknown } | undefined {
  const h = byStore.get(store);
  const source = h?.sources.get(trialId);
  if (source) return { data: source.serialize?.() };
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
