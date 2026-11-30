import type { LoupePoint } from '../lens/lensTypes';
import type { LensRegions } from '../regions/lensRegions';
import type { LensSource } from '../sources/lensSource';

/**
 * The source the region under `client` offers a lite lens: its Live source, else its Pixels one, walking out from
 * the innermost region holding the topmost element there. A region holding `slot` is skipped, since a lens would
 * show its own interior.
 */
export function regionSourceAt<C>(
  regions: LensRegions<C>,
  doc: Document,
  client: LoupePoint,
  slot: HTMLElement | null = null,
): LensSource<C> | null {
  const stack = doc.elementsFromPoint?.(client.x, client.y) ?? [];
  const top = stack.find((el) => !slot?.contains(el)) ?? null;
  for (let r = regions.regionOf(top); r; r = regions.regionOf(r.element.parentElement)) {
    if (slot && r.element.contains(slot)) continue;
    const source = r.sources.live ?? r.sources.pixels;
    if (source) return source;
  }
  return null;
}
