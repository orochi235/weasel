import { useEffect } from 'react';
import { focusedElementOf } from '@weasel-js/gestures';
import { useLatest } from '@weasel-js/react';
import { rootOf } from '../../focusNear';

// A menu can be portaled into another document (a popout) or a shadow root, so it reads both from its own
// elements, never from the ambient `document` and `window`, and tests nodes without `instanceof`, which a popout's
// nodes, made in another realm, fail.

/** Whether `t` is a DOM node, from any document's realm. */
export function isNode(t: EventTarget | null | undefined): t is Node {
  return typeof (t as Node | null | undefined)?.nodeType === 'number';
}

/** The element with id `id` in the document or shadow root `el` is drawn in. */
export function byIdNear(el: Node | null | undefined, id: string): HTMLElement | null {
  return (el ? rootOf(el) : document).getElementById(id);
}

/** The window `el` is drawn in. */
export function viewOf(el: Node | null | undefined): Window {
  return el?.ownerDocument?.defaultView ?? window;
}

export function canReturnMenuFocus(doc: Document, owns: (target: Element | null) => boolean, quiet = false): boolean {
  const focused = focusedElementOf(doc.activeElement);
  return owns(focused) || (!quiet && (focused === null || focused === doc.body));
}

export function navigateMenuLink(el: Node, href: string, newTab = false): void {
  const view = viewOf(el);
  const url = new URL(href, el.ownerDocument?.baseURI ?? view.document.baseURI);
  if (newTab) view.open(url.href, '_blank', 'noopener');
  else view.location.assign(url.href);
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
