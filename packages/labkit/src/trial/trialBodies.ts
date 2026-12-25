import { createEmitter, createPart } from '@weasel-js/registry';
import { useLayoutEffect } from 'react';
import type { LabStore } from '../state/store';

/** Which trials of a lab have their body committed and shown now. */
export interface TrialBodies {
  /** What stands for trial `trialId`'s body since it last committed, or null while none is shown. A body that goes
   *  away and commits again answers a new one. */
  shown(trialId: string): object | null;
  subscribe(listener: () => void): () => void;
}

interface Shown {
  token: object;
  count: number;
}

function createBodies(): TrialBodies & {
  add(trialId: string): () => void;
} {
  const byTrial = new Map<string, Shown>();
  const changed = createEmitter();
  return {
    shown: (trialId) => byTrial.get(trialId)?.token ?? null,
    subscribe: changed.subscribe,
    add(trialId) {
      const known = byTrial.get(trialId);
      if (known) known.count += 1;
      else {
        byTrial.set(trialId, { token: {}, count: 1 });
        changed.emit();
      }
      return () => {
        const now = byTrial.get(trialId);
        if (!now) return;
        now.count -= 1;
        if (now.count > 0) return;
        byTrial.delete(trialId);
        changed.emit();
      };
    },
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
