import { composedParentOf } from '@weasel-js/gestures';

/** Calls `onScroll` whenever something scrolls in the document `el` is in, or in a shadow tree it is drawn in, whose
 *  scrolls are heard only there. Returns the stop. */
export function onScrollAround(el: Element, onScroll: () => void): () => void {
  const roots = new Set<Node>([el.ownerDocument]);
  for (let at: Element | null = el; at; at = composedParentOf(at)) roots.add(at.getRootNode());
  for (const root of roots) root.addEventListener('scroll', onScroll, { capture: true, passive: true });
  return () => { for (const root of roots) root.removeEventListener('scroll', onScroll, { capture: true }); };
}
