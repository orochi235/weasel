import { createEmitter, createPart } from '@weasel-js/registry';
import type { LabStore } from '../state/store';
import type { ClockCapability } from './trialClock';

/** The clock a mounted trial's setup took up: its own, declared by `spec` under the trial's resolved config (made or
 *  still to be registered), the lab's, or none. */
export type TrialClockDeclaration =
  { kind: 'own'; spec: ClockCapability } | { kind: 'lab' } | { kind: 'none' };

/** What each mounted trial of a lab declares for its clock. */
export interface TrialClockDeclarations {
  /** `undefined` for a trial not mounted: not known yet, which is not the same as no clock. */
  get(trialId: string): TrialClockDeclaration | undefined;
  /** `owner`, the setup publishing it, declares `declaration` for `trialId`; the newest owner's is the one shown. */
  set(trialId: string, owner: object, declaration: TrialClockDeclaration): void;
  /** `owner` no longer declares for `trialId`; the declaration it displaced, if any, is shown again. */
  delete(trialId: string, owner: object): void;
  /** Told when a trial's declaration becomes known, changes kind, or is gone. A new spec of the same kind tells no
   *  one: readers that need it read it when they act. */
  subscribe(listener: () => void): () => void;
}

function createDeclarations(): TrialClockDeclarations {
  /** Each trial's declarations by the setup that made them, oldest first; the last is the one shown, as the clock
   *  registry shows an id's newest registration. */
  const byTrial = new Map<string, Map<object, TrialClockDeclaration>>();
  const changed = createEmitter();
  const get = (trialId: string) => [...(byTrial.get(trialId)?.values() ?? [])].at(-1);
  /** Runs `write`, telling listeners if the kind `trialId` shows changed. */
  const writing = (trialId: string, write: () => void): void => {
    const was = get(trialId)?.kind;
    write();
    if (get(trialId)?.kind !== was) changed.emit();
  };
  return {
    get,
    set(trialId, owner, declaration) {
      writing(trialId, () => {
        const owners = byTrial.get(trialId) ?? new Map<object, TrialClockDeclaration>();
        byTrial.set(trialId, owners);
        // An owner already there keeps its place, so an older view that renders again stays under a newer one.
        owners.set(owner, declaration);
      });
    },
    delete(trialId, owner) {
      writing(trialId, () => {
        const owners = byTrial.get(trialId);
        if (owners?.delete(owner) && owners.size === 0) byTrial.delete(trialId);
      });
    },
    subscribe: changed.subscribe,
  };
}

/** The clock declarations of the trials of the lab `store` belongs to, as their clock setups publish them. The lab
 *  reads these rather than asking an instrument's `clock` itself, which would see the stored config, not the one the
 *  trial resolved. */
export const trialClockDeclarations: (store: LabStore) => TrialClockDeclarations = createPart(
  (_store: LabStore) => createDeclarations(),
);
