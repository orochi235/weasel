import type { TimelineSpec } from './types';

const isSpec = (value: unknown): value is TimelineSpec =>
  !!value && typeof value === 'object' && typeof (value as { duration?: unknown }).duration === 'number';

/** A declared timeline as a function of config: a spec stands for itself at every config, a function is called with
 *  the config. Anything else, from the function too, declares none. `adapt` turns the trial's config into what the
 *  function is handed. */
export function timelineOf(
  value: unknown,
  adapt: (config: unknown) => unknown = (config) => config,
): ((config: unknown) => TimelineSpec | null) | null {
  if (isSpec(value)) return () => value;
  if (typeof value === 'function')
    return (config) => {
      const spec: unknown = (value as (input: unknown) => unknown)(adapt(config));
      return isSpec(spec) ? spec : null;
    };
  return null;
}
