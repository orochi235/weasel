import type { RenderContext } from '@weasel-js/labkit';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { openingState } from '../story/openingState';
import type { LoadedStory } from '../story/types';
import { storyConfig } from './globals';
import { type OpeningFault, openingFaultOf, openingFaultState } from './openingFault';

/** The state a trial of `story` opens on under `config`, or the one that says its initializer threw. */
export function openingOrFault(story: Pick<LoadedStory, 'initialState'>, config: unknown): unknown {
  try {
    return openingState(story, config);
  } catch (error) {
    return openingFaultState(error);
  }
}

export interface OpeningStateOptions {
  story: LoadedStory;
  state: unknown;
  /** The story's own config, the same object until one of its values changes. */
  config: unknown;
  latest: RefObject<Pick<RenderContext<unknown, unknown>, 'config' | 'setState'>>;
  /** While true, the config is not all in, so the initializer waits. */
  hold: boolean;
}

/**
 * Runs `story`'s initializer for a trial that has no state from it yet, and writes what it answers, or its fault, to
 * the trial. A trial already at a fault runs it again when it mounts, as after a reload, and when its config changes.
 */
export function useOpeningState({ story, state, config, latest, hold }: OpeningStateOptions): { pending: boolean; fault: OpeningFault | undefined } {
  const fault = openingFaultOf(state);
  const [pending, setPending] = useState(() => story.initialState !== null && (state === null || fault !== undefined));
  const started = useRef(false);
  const tried = useRef<{ fault: OpeningFault | undefined; config: unknown }>({ fault, config });
  useEffect(() => {
    if (hold) return;
    const last = tried.current;
    tried.current = { fault, config };
    if (pending) {
      if (started.current) return;
      started.current = true;
    } else if (!fault || last.fault !== fault || last.config === config) {
      // A fault that has just come in is of the config beside it: a reset ran the initializer itself.
      return;
    }
    const next = openingOrFault(story, storyConfig(latest.current.config));
    if (!fault || openingFaultOf(next)?.message !== fault.message) latest.current.setState(next);
    setPending(false);
  }, [story, fault, config, latest, hold, pending]);
  return { pending, fault };
}
