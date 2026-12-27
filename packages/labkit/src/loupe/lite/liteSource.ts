import type { LoupeMode } from '@weasel-js/loupe';
import { createPart } from '@weasel-js/registry';
import type { Remeasurable } from '../lens/useLensRemeasure';
import type { LensRegions } from '../regions/lensRegions';
import { createRoutedSource } from '../regions/routedSource';
import type { LensSource } from '../sources/lensSource';

/** The routed source a lite lens shows in each mode. */
type LiteSources = Record<LoupeMode, LensSource<unknown> & Remeasurable>;

/** The routed source of `first`, else of `second`. A color comes from `second` too where what `first` shows has none to
 *  give: a Live source can show DOM and sample nothing over a canvas that can be read. */
function eitherKind(
  regions: LensRegions<unknown>,
  first: 'live' | 'pixels',
  second: 'live' | 'pixels',
): LensSource<unknown> & Remeasurable {
  const other = createRoutedSource(regions, second, null);
  const source = createRoutedSource(regions, first, other);
  return {
    ...source,
    sample: (client, through, doc) =>
      source.sample?.(client, through, doc) ?? other.sample?.(client, through, doc) ?? null,
  };
}

const liteSourcesOf = createPart(
  (regions: LensRegions<unknown>): LiteSources => ({
    vector: eitherKind(regions, 'live', 'pixels'),
    pixel: eitherKind(regions, 'pixels', 'live'),
  }),
);

/**
 * What a lite lens shows over a lab's regions: under `'vector'` the Live source of the region under its reticle, else
 * the Pixels one, and under `'pixel'` Pixels first, else Live, walking out the way the full loupe's routed sources do.
 * One per set of regions and mode, so the lens and the lab's eyedropper share it. Its `remeasure` routes the fallback
 * too, since a lens handed to the fallback is updated through it.
 */
export function liteSourceOf(
  regions: LensRegions<unknown>,
  mode: LoupeMode = 'vector',
): LensSource<unknown> & Remeasurable {
  return liteSourcesOf(regions)[mode];
}
