import type { LoadedStory } from './types';

export const toError = (error: unknown): Error => (error instanceof Error ? error : new Error(String(error)));

/** One story, prepared to render, or why it could not be. */
export type StoryOutcome = { story: LoadedStory } | { fault: Error };

/** `story` once `prepare` has run on it. Never rejects, so one story's failure is its own. */
export async function prepareStory(
  story: LoadedStory,
  prepare: ((story: LoadedStory) => void | Promise<void>) | undefined,
): Promise<StoryOutcome> {
  try {
    await prepare?.(story);
    return { story };
  } catch (error) {
    return { fault: toError(error) };
  }
}
