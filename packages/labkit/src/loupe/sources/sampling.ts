import type { LoupePoint } from '../lens/lensTypes';
import type { LensSource } from './lensSource';

/** What an eyedropper picks through `source`: the color it shows at a client point, or null where it has none to
 *  give, as with no source or one that does not sample. `doc` is the document `client` is in. */
export function sampleOf<C>(
  source: LensSource<C> | null | undefined,
): (client: LoupePoint, doc?: Document) => string | null {
  return (client, doc) => source?.sample?.(client, undefined, doc) ?? null;
}
