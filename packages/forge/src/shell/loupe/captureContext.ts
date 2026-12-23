import { createEmitter } from '@weasel-js/registry';
import { createContext } from 'react';
import { type StoryGlobals, type StoryLayout, stableStringify } from '../../protocol/messages';
import type { IndexEntry } from '../../story/types';
import type { CssOverrides } from '../cssVars/overrides';

/** A count of story edits since the workshop loaded: a capture taken at an older one shows a story that is gone. */
export interface Revision {
  get(): number;
  subscribe(listener: () => void): () => void;
}

export function createRevision(): Revision & { bump(): void } {
  let n = 0;
  const bumped = createEmitter<[]>();
  return {
    get: () => n,
    subscribe: bumped.subscribe,
    bump() {
      n += 1;
      bumped.emit();
    },
  };
}

/** What a trial renders its story from, as a capture of it needs them. */
export interface TrialInputs {
  entry: Pick<IndexEntry, 'id' | 'isolate'>;
  layout: StoryLayout;
  /** The trial's whole config, forge's `$` keys included. */
  config: unknown;
  state: unknown;
  /** The globals the story declares for itself, which win over the lab's and any lens's; absent where it declares
   *  none, or before an isolated story's frame reports them. */
  storyGlobals?: StoryGlobals;
  overrides: CssOverrides;
  /** Where the story's playhead stands while paused, read when a capture is taken; null while it plays, or with no
   *  timeline. */
  playhead(): number | null;
}

/** Each story trial's inputs, by trial id, published by the trial and read by a Pixels lens over it. */
export interface CaptureTrials {
  /** Returns the withdrawal, which leaves a later publish for the same trial standing. */
  publish(trialId: string, inputs: TrialInputs): () => void;
  get(trialId: string): TrialInputs | null;
  /** The globals each trial's story declares for itself, by trial id: the same map until one of them changes. */
  storyGlobals(): ReadonlyMap<string, StoryGlobals>;
  subscribe(listener: () => void): () => void;
}

export function createCaptureTrials(): CaptureTrials {
  // Each publish is its own entry, so withdrawing one leaves a later publish of the same inputs standing.
  const trials = new Map<string, { inputs: TrialInputs }>();
  const changed = createEmitter<[]>();
  let globals: ReadonlyMap<string, StoryGlobals> = new Map();
  const declare = (trialId: string, next: StoryGlobals | undefined) => {
    const was = globals.get(trialId);
    if (was === next || (was && next && stableStringify(was) === stableStringify(next))) return;
    const all = new Map(globals);
    if (next) all.set(trialId, next);
    else all.delete(trialId);
    globals = all;
  };
  return {
    publish(trialId, inputs) {
      const published = { inputs };
      trials.set(trialId, published);
      declare(trialId, inputs.storyGlobals);
      changed.emit();
      return () => {
        if (trials.get(trialId) !== published) return;
        trials.delete(trialId);
        declare(trialId, undefined);
        changed.emit();
      };
    },
    storyGlobals: () => globals,
    get: (trialId) => trials.get(trialId)?.inputs ?? null,
    subscribe: changed.subscribe,
  };
}

/** Where a Pixels lens asks for captures, and what it captures from; null where no dev server takes captures. */
export interface LoupeCapture {
  /** The dev server's base, under which its capture endpoint answers. */
  base: string;
  trials: CaptureTrials;
  revision: Revision;
}

export const LoupeCaptureContext = createContext<LoupeCapture | null>(null);

/** Each story trial's inputs, which the lenses read with or without a dev server taking captures; null outside a
 *  workshop. */
export const LoupeTrialsContext = createContext<CaptureTrials | null>(null);
