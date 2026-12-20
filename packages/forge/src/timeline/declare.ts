import type { LoadedStory } from '../story/types';
import type { TimelineSpec } from './types';

const isSpec = (value: unknown): value is TimelineSpec =>
  !!value && typeof value === 'object' && typeof (value as { duration?: unknown }).duration === 'number';

/** A declared timeline as a function of config: a spec stands for itself at every config, a function is called with
 *  the config. Anything else, from the function too, declares none. `adapt` turns the trial's config into what the
 *  function is handed, for the trial asking. */
export function timelineOf(
  value: unknown,
  adapt: (config: unknown, trialId: string | null) => unknown = (config) => config,
): LoadedStory['timeline'] {
  if (isSpec(value)) return () => value;
  if (typeof value === 'function')
    return (config, trialId = null) => {
      const spec: unknown = (value as (input: unknown) => unknown)(adapt(config, trialId));
      return isSpec(spec) ? spec : null;
    };
  return null;
}
