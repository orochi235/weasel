import { useId, useLayoutEffect, useState } from 'react';
import { withStoryGlobals } from '../../shell/globals';
import type { LoadedStory } from '../../story/types';
import { useEnv } from './envContext';
import { type StoryRows, variantRows } from './variants';

const NONE: ReadonlyMap<LoadedStory, StoryRows> = new Map();

/** `story`'s rows as `trialId` is answered. A story's own code decides which show, so a throw is that story's alone. */
function rowsOf(story: LoadedStory, trialId: string): StoryRows {
  try {
    return { rows: variantRows(story.config, { trialId }) };
  } catch (error) {
    return { error };
  }
}

/**
 * Each of `stories`' variant rows under the globals its specimens render with, read again as its answers move. Empty
 * until the first layout effect, which runs before paint: a story answers by its globals only once it has been handed them.
 */
export function useVariantRows(stories: readonly LoadedStory[]): ReadonlyMap<LoadedStory, StoryRows> {
  const { globals } = useEnv();
  // An id of its own: other trials and lens copies in the document ask the same stories under other globals.
  const trialId = useId();
  const [rows, setRows] = useState(NONE);
  useLayoutEffect(() => {
    for (const { answers, globals: own } of stories) answers?.setGlobals?.(trialId, withStoryGlobals(globals, own));
    const read = () => setRows(new Map(stories.map((story) => [story, rowsOf(story, trialId)])));
    read();
    const offs = stories.map(({ answers }) => answers?.subscribe(trialId, read));
    return () => {
      for (const off of offs) off?.();
      for (const { answers } of stories) answers?.setGlobals?.(trialId, undefined);
    };
  }, [stories, globals, trialId]);
  return rows;
}
