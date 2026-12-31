import { createKeyedEmitter, createPart, type KeyedEmitter } from '@weasel-js/registry';

const heard = new WeakMap<object, KeyedEmitter<string>>();

/** Hear each time trial `trialId` of the lab store `store` starts its undo afresh: a Reset,
 *  or a snapshot loaded over it. Returns the stop. */
export function onTrialRestart(store: object, trialId: string, listener: () => void): () => void {
  let byTrial = heard.get(store);
  if (!byTrial) {
    byTrial = createKeyedEmitter();
    heard.set(store, byTrial);
  }
  return byTrial.subscribe(trialId, listener);
}

/** Tell trial `trialId`'s listeners that it starts its undo afresh. */
export function announceTrialRestart(store: object, trialId: string): void {
  heard.get(store)?.emit(trialId);
}

/** What starts a trial over: a snapshot loaded over it, or a Reset. */
export type TrialRestartKind = 'load' | 'reset';

/** How often a trial has started over since its store was made, and how it last did. */
export interface TrialRestarts {
  readonly loads: number;
  readonly resets: number;
  readonly last: TrialRestartKind | null;
}

const NO_RESTARTS: TrialRestarts = { loads: 0, resets: 0, last: null };

const restartsOf = createPart((_store: object) => new Map<string, TrialRestarts>());

/** Trial `id`'s restarts in `store`, for a render to tell a new one from those it has seen. */
export function trialRestarts(store: object, id: string): TrialRestarts {
  return restartsOf(store).get(id) ?? NO_RESTARTS;
}

/** Forget the counters when a trial leaves the store. */
export function forgetTrialRestarts(store: object, id: string): void {
  restartsOf(store).delete(id);
}

/** Count a restart of trial `id` before the store holds the record it writes, so the render sees it. */
export function markTrialRestart(store: object, id: string, kind: TrialRestartKind): void {
  const marks = restartsOf(store);
  const { loads, resets } = trialRestarts(store, id);
  marks.set(
    id,
    kind === 'load'
      ? { loads: loads + 1, resets, last: kind }
      : { loads, resets: resets + 1, last: kind },
  );
}
