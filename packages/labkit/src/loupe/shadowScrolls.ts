import { watchOpenTree } from './watchOpenTree';

const CAPTURE = { capture: true, passive: true } as const;

/** Calls `onScroll` for scrolls inside the open shadow roots under `root`. Returns the detach.
 * An open root attached to an existing host is discovered on interaction or an observed host mutation, so an
 * earlier programmatic scroll inside it can go unheard. */
export function watchShadowScrolls(root: Element, onScroll: () => void): () => void {
  return watchOpenTree(root, undefined, (shadow) => {
    shadow.addEventListener('scroll', onScroll, CAPTURE);
    return () => shadow.removeEventListener('scroll', onScroll, CAPTURE);
  });
}
