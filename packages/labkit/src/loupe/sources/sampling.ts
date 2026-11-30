import type { LensSource } from '../lens/lensSource';
import type { LoupePoint } from '../lens/lensTypes';

/** What an eyedropper picks through `source`: the color it shows at a client point, or null where it has none to
 *  give, as with no source or one that does not sample. */
export function sampleOf<C>(
  source: LensSource<C> | null | undefined,
): (client: LoupePoint) => string | null {
  return (client) => source?.sample?.(client) ?? null;
}
