import { createPart } from '@weasel-js/registry';
import type { LabStore } from '../state/store';

/** How many snapshots have been loaded over each trial of a store, by its id. */
const loadsOf = createPart((_store: LabStore) => new Map<string, number>());

/** How many snapshots have been loaded over trial `id`: a trial's clock reopens from its record when this changes. */
export function trialLoadCount(store: LabStore, id: string): number {
  return loadsOf(store).get(id) ?? 0;
}

/** Note a snapshot loaded over trial `id`, before the store tells anyone of the record it wrote. */
export function markTrialLoaded(store: LabStore, id: string): void {
  loadsOf(store).set(id, trialLoadCount(store, id) + 1);
}
