import { createEmitter, createHolds, createPart } from '@weasel-js/registry';
import { useLayoutEffect } from 'react';
import type { LabStore } from '../state/store';

/** Which trials of a lab have their body committed and shown now. */
export interface TrialBodies {
  /** What stands for trial `trialId`'s body since it last committed, or null while none is shown. A body that goes
   *  away and commits again answers a new one. */
  shown(trialId: string): object | null;
  subscribe(listener: () => void): () => void;
}

function createBodies(): TrialBodies & {
  add(trialId: string): () => void;
} {
  const tokens = new Map<string, object>();
  const changed = createEmitter();
  const show = (trialId: string, token: object | null): void => {
    if (token) tokens.set(trialId, token);
    else tokens.delete(trialId);
    changed.emit();
  };
  const holds = createHolds<string>((trialId) => {
    show(trialId, {});
    return () => show(trialId, null);
  });
  return {
    shown: (trialId) => tokens.get(trialId) ?? null,
    subscribe: changed.subscribe,
    add: holds.hold,
  };
}

const bodiesOf = createPart((_store: LabStore) => createBodies());

/** The bodies of the trials of the lab `store` belongs to, as each says it has committed. */
export const trialBodies: (store: LabStore) => TrialBodies = bodiesOf;

/** Rendered beside a trial's body, in its tree: its layout effect runs only once the body has committed, and is
 *  undone while the body is hidden, as a Suspense fallback above it hides it. */
export function TrialBodyShown({ store, trialId }: { store: LabStore; trialId: string }): null {
  useLayoutEffect(() => bodiesOf(store).add(trialId), [store, trialId]);
  return null;
}
