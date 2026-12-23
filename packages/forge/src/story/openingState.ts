import type { LoadedStory } from './types';

/** The state `story` opens on under `config`: its initializer's own answer, `undefined` included, else null. */
export function openingState(story: Pick<LoadedStory, 'initialState'>, config: unknown): unknown {
  return story.initialState ? story.initialState(config) : null;
}
