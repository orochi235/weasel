import { useEffect } from 'react';
import { useLatest } from '@weasel-js/react';

// A menu can be portaled into another document (a popout) or a shadow root, so it reads both from its own
// elements, never from the ambient `document` and `window`, and tests nodes without `instanceof`, which a popout's
// nodes, made in another realm, fail.

/** Whether `t` is a DOM node, from any document's realm. */
export function isNode(t: EventTarget | null | undefined): t is Node {
  return typeof (t as Node | null | undefined)?.nodeType === 'number';
}

/** The document or shadow root `el` is drawn in, where ids under it are looked up and its focus is read. */
export function rootOf(el: Node): Document | ShadowRoot {
  const root = el.getRootNode();
  if (root.nodeType === Node.DOCUMENT_NODE || (root.nodeType === Node.DOCUMENT_FRAGMENT_NODE && 'host' in root)) {
    return root as Document | ShadowRoot;
  }
  return el.ownerDocument ?? document;
}

/** The element with id `id` in the document or shadow root `el` is drawn in. */
export function byIdNear(el: Node | null | undefined, id: string): HTMLElement | null {
  return (el ? rootOf(el) : document).getElementById(id);
}

/** What has focus in the document or shadow root `el` is drawn in. */
export function activeNear(el: Node | null | undefined): Element | null {
  return (el ? rootOf(el) : document).activeElement;
}

/** The window `el` is drawn in. */
export function viewOf(el: Node | null | undefined): Window {
  return el?.ownerDocument?.defaultView ?? window;
}

/** Listen for `type` on the window the node `nodeOf` names is drawn in, read once mounted, while `enabled`. */
export function useViewEvent<K extends keyof WindowEventMap>(
  nodeOf: () => Node | null | undefined, type: K, handler: (e: WindowEventMap[K]) => void,
  { capture = false, passive, enabled = true }: { capture?: boolean; passive?: boolean; enabled?: boolean } = {},
): void {
  const latest = useLatest({ nodeOf, handler });
  useEffect(() => {
    if (!enabled) return;
    const view = viewOf(latest.current.nodeOf());
    const listener = (e: WindowEventMap[K]) => latest.current.handler(e);
    view.addEventListener(type, listener, { capture, passive });
    return () => view.removeEventListener(type, listener, { capture });
  }, [latest, type, capture, passive, enabled]);
}
