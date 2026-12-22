import { memo, useState } from 'react';
import { StoryHost } from '../frame/StoryHost';
import type { StoryGlobals } from '../protocol/messages';
import type { Decorator, LoadedStory, StoryContext } from '../story/types';

export interface StoryBodyProps {
  story: LoadedStory;
  config: StoryContext['config'];
  setConfig: StoryContext['setConfig'];
  state: unknown;
  setState: StoryContext['setState'];
  globals: StoryGlobals;
  decorators: readonly Decorator[];
  initializationFault?: { error: unknown } | undefined;
  onError: (error: unknown) => void;
}

/**
 * A count bumped whenever the story's config, state or globals change: each new input retries a render the boundary
 * caught, as the frame does on each message. State, not a ref: a render React throws away takes its bump with it.
 */
function useInputKey(config: unknown, state: unknown, globals: StoryGlobals): number {
  const [seen, setSeen] = useState({ config, state, globals, key: 0 });
  if (seen.config === config && seen.state === state && seen.globals === globals) return seen.key;
  const key = seen.key + 1;
  setSeen({ config, state, globals, key });
  return key;
}

/** Calls `render` only when its inputs change, as Storybook does: the lab re-renders a trial for its own reasons, and a
 *  story declaring a component inside `render` remounts it on every extra call. */
export const StoryBody = memo(function StoryBody({ story, config, setConfig, state, setState, globals, decorators, initializationFault, onError }: StoryBodyProps) {
  const resetKey = useInputKey(config, state, globals);
  const storyCtx: StoryContext = { config, setConfig, state, setState, globals, title: story.title, name: story.name };
  return <StoryHost story={story} ctx={storyCtx} decorators={decorators} resetKey={initializationFault ? 0 : resetKey} initializationFault={initializationFault} onError={onError} />;
});
