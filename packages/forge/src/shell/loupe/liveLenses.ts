import { createContext } from 'react';
import { createEmitter } from '@weasel-js/registry';
import type { ForgeComparison, ResolveContext } from './conditions';
import type { TrialHit } from './trialAt';

/** One Live lens cell's ask of the trial under its reticle: render a copy into `slot`, magnified about `hit.local`. */
export interface LiveRequest {
  /** The lens's id; a cell showing a comparison adds `~compared`, so a Split lens's two cells are two requests. */
  lensId: string;
  slot: HTMLElement;
  hit: TrialHit;
  /** Slot px each host px is drawn at, on each axis: the lens's factor over the host's scale and the slot's
   *  (`lensFactor`), so the page shows the copy at the lens's factor. */
  factor: { x: number; y: number };
  /** The slot's size, in CSS px. */
  size: { width: number; height: number };
  /** What the copy compares against, resolved over the trial's own globals, pins included; null shows the story
   *  as it is. */
  compare: ForgeComparison | null;
  ctx: ResolveContext;
  /** Config values written over the trial's at their paths. */
  args: Readonly<Record<string, unknown>>;
}

/** The Live requests standing, by lens, read by each trial for the copies it owes. */
export interface LiveLenses {
  /** `null` withdraws the lens's request. */
  set(lensId: string, request: LiveRequest | null): void;
  /** The same array until a request changes. */
  forTrial(trialId: string): readonly LiveRequest[];
  subscribe(listener: () => void): () => void;
}

const NONE: readonly LiveRequest[] = [];

export function createLiveLenses(): LiveLenses {
  const requests = new Map<string, LiveRequest>();
  const changed = createEmitter();
  let byTrial = new Map<string, readonly LiveRequest[]>();
  return {
    set(lensId, request) {
      if (request === null) {
        if (!requests.delete(lensId)) return;
      } else requests.set(lensId, request);
      byTrial = new Map();
      changed.emit();
    },
    forTrial(trialId) {
      const found = byTrial.get(trialId);
      if (found) return found;
      const mine = [...requests.values()].filter((r) => r.hit.trialId === trialId);
      // Not kept: every trial asks, and nothing clears the ids of closed ones until some lens's request changes.
      if (mine.length === 0) return NONE;
      byTrial.set(trialId, mine);
      return mine;
    },
    subscribe: changed.subscribe,
  };
}

/** The workshop's Live requests; null outside a workshop, where no trial renders copies. */
export const LiveLensesContext = createContext<LiveLenses | null>(null);
