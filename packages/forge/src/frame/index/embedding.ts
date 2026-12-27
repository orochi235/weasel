import type { LoadedStory } from '../../story/types';
import type { IndexEnv } from './envContext';

/** Why an index page links to a story in place of embedding it. */
export type Apart = { kind: 'lab' } | { kind: 'isolated'; reason: string };

/** Why the page links to `story` rather than embed it, or null for a story it embeds. */
export function apartFrom(story: LoadedStory, env: Pick<IndexEnv, 'labs'>): Apart | null {
  if (env.labs?.includes(story.id)) return { kind: 'lab' };
  return story.isolate === null ? null : { kind: 'isolated', reason: story.isolate };
}
