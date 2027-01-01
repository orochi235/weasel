import { watchColorScheme } from '@weasel-js/react';
import type { LensRegions } from './regions/lensRegions';
import { watchShadowScrolls } from './shadowScrolls';
import { rootsAround, watchMoves } from './watchMoves';

/** What {@link watchBeneath} tells. */
export interface BeneathWatcher {
  /** `el` may be drawn elsewhere, or at another size. */
  moved: () => void;
  /** Something in `el` may look different, or lie elsewhere in it, with nothing rendered. */
  changed: () => void;
}

/** Calls `onUnveiled` when an element gains or loses `data-pending`: a story's host takes no pointer while it has it, so
 *  a hit test skips the host. The host can sit above a lab, as a workshop's does. */
function watchPending(el: Element, onUnveiled: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver(onUnveiled);
  for (const root of [el.ownerDocument.documentElement, ...rootsAround(el)])
    observer.observe(root, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-pending'],
    });
  return () => observer.disconnect();
}

/** Remeasures once per frame when registered regions move or change. */
function watchRegions(el: Element, regions: LensRegions<unknown>, changed: () => void): () => void {
  const window = el.ownerDocument.defaultView;
  if (!window) return () => {};
  let frame: number | undefined;
  const queue = () => {
    frame ??= window.requestAnimationFrame(() => {
      frame = undefined;
      changed();
    });
  };
  const watches = new Map<HTMLElement, () => void>();
  const sync = () => {
    const elements = new Set(regions.all().map(({ element }) => element));
    for (const [element, off] of watches) {
      if (elements.has(element)) continue;
      off();
      watches.delete(element);
    }
    for (const element of elements) {
      if (!watches.has(element)) watches.set(element, watchMoves(element, queue));
    }
  };
  sync();
  const offRegions = regions.subscribe(() => {
    sync();
    queue();
  });
  return () => {
    offRegions();
    for (const off of watches.values()) off();
    if (frame !== undefined) window.cancelAnimationFrame(frame);
  };
}

/**
 * Watches for whatever can change what lies under a still lens over `el`, with no render to say so: `el` moving or
 * resizing (`watchMoves`), a scroll inside an open shadow root in it, a story's host coming off `data-pending`, and the
 * system color scheme, which an `auto` theme follows. Returns the detach.
 */
export function watchBeneath(
  el: Element,
  { moved, changed }: BeneathWatcher,
  regions?: LensRegions<unknown> | null,
): () => void {
  const offs = [
    watchMoves(el, moved),
    watchShadowScrolls(el, changed),
    watchPending(el, changed),
    watchColorScheme(changed),
  ];
  if (regions) offs.push(watchRegions(el, regions, changed));
  return () => {
    for (const off of offs) off();
  };
}
