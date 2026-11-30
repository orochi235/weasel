import { createPart } from '@weasel-js/registry';
import type { LensRegions } from '../regions/lensRegions';
import { createRoutedSource } from '../regions/routedSource';
import type { LensSource } from '../sources/lensSource';

/**
 * What a lite lens shows over a lab's regions: the Live source of the region under its reticle, else the Pixels one,
 * walking out the way the full loupe's routed sources do. One per set of regions, so the lens and the lab's
 * eyedropper share it.
 */
export const liteSourceOf = createPart(
  (regions: LensRegions<unknown>): LensSource<unknown> =>
    createRoutedSource(regions, 'live', createRoutedSource(regions, 'pixels', null)),
);
