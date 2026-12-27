import { watchColorScheme } from '@weasel-js/react';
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

/**
 * Watches for whatever can change what lies under a still lens over `el`, with no render to say so: `el` moving or
 * resizing (`watchMoves`), a scroll inside an open shadow root in it, a story's host coming off `data-pending`, and the
 * system color scheme, which an `auto` theme follows. Returns the detach.
 */
export function watchBeneath(el: Element, { moved, changed }: BeneathWatcher): () => void {
  const offs = [
    watchMoves(el, moved),
    watchShadowScrolls(el, changed),
    watchPending(el, changed),
    watchColorScheme(changed),
  ];
  return () => {
    for (const off of offs) off();
  };
}
