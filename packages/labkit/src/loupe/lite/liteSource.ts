import type { LoupeMode } from '@weasel-js/loupe';
import { createPart } from '@weasel-js/registry';
import type { Remeasurable } from '../lens/useLensRemeasure';
import type { LensRegions } from '../regions/lensRegions';
import { createRoutedSource } from '../regions/routedSource';
import type { LensSource } from '../sources/lensSource';

/** The routed source a lite lens shows in each mode. */
type LiteSources = Record<LoupeMode, LensSource<unknown> & Remeasurable>;

const liteSourcesOf = createPart(
  (regions: LensRegions<unknown>): LiteSources => ({
    vector: createRoutedSource(regions, 'live', createRoutedSource(regions, 'pixels', null)),
    pixel: createRoutedSource(regions, 'pixels', createRoutedSource(regions, 'live', null)),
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
