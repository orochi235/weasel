import { createEmitter, createPart } from '@weasel-js/registry';
import type { LabStore } from '../state/store';
import type { ClockCapability } from './trialClock';

/** The clock a mounted trial's setup took up: its own, declared by `spec` under the trial's resolved config (made or
 *  still to be registered), the lab's, or none. */
export type TrialClockDeclaration =
  | { kind: 'own'; spec: ClockCapability }
  | { kind: 'lab' }
  | { kind: 'none' };

/** What each mounted trial of a lab declares for its clock. */
export interface TrialClockDeclarations {
  /** `undefined` for a trial not mounted: not known yet, which is not the same as no clock. */
  get(trialId: string): TrialClockDeclaration | undefined;
  /** `owner`, the setup publishing it, declares `declaration` for `trialId`. */
  set(trialId: string, owner: object, declaration: TrialClockDeclaration): void;
  /** `owner` no longer declares for `trialId`; another setup's declaration stays. */
  delete(trialId: string, owner: object): void;
  /** Told when a trial's declaration becomes known, changes kind, or is gone. A new spec of the same kind tells no
   *  one: readers that need it read it when they act. */
  subscribe(listener: () => void): () => void;
}

function createDeclarations(): TrialClockDeclarations {
  const byTrial = new Map<string, { owner: object; declaration: TrialClockDeclaration }>();
  const changed = createEmitter();
  return {
    get: (trialId) => byTrial.get(trialId)?.declaration,
    set(trialId, owner, declaration) {
      const was = byTrial.get(trialId)?.declaration;
      byTrial.set(trialId, { owner, declaration });
      if (was?.kind !== declaration.kind) changed.emit();
    },
    delete(trialId, owner) {
      if (byTrial.get(trialId)?.owner !== owner) return;
      byTrial.delete(trialId);
      changed.emit();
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
