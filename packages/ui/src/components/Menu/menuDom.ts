import { useEffect } from 'react';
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

export function menuTriggerName(el: Element): string {
  const labelFrom = (label: Element) => label.getAttribute('aria-label')?.trim() || label.textContent?.trim() || '';
  const ids = el.getAttribute('aria-labelledby')?.trim().split(/\s+/) ?? [];
  const labels = ids.map((id) => byIdNear(el, id)).filter((label) => label !== null);
  const referenced = labels.map(labelFrom).filter(Boolean).join(' ');
  const associated = [...((el as HTMLButtonElement).labels ?? [])].map(labelFrom).filter(Boolean).join(' ');
  return referenced || el.getAttribute('aria-label')?.trim() || associated || el.textContent?.trim() || '';
}

/** The window `el` is drawn in. */
export function viewOf(el: Node | null | undefined): Window {
  return el?.ownerDocument?.defaultView ?? window;
}

function viewportOrigin(view: Window): { root: Window; x: number; y: number } {
  let root = view;
  let x = 0;
  let y = 0;
  for (let frame = root.frameElement; frame; frame = root.frameElement) {
    // The frame's document starts at its content box: inside its border and its padding.
    const rect = frame.getBoundingClientRect();
    const style = viewOf(frame).getComputedStyle(frame);
    x += rect.left + frame.clientLeft + (parseFloat(style.paddingLeft) || 0);
    y += rect.top + frame.clientTop + (parseFloat(style.paddingTop) || 0);
    root = viewOf(frame);
  }
  return { root, x, y };
}

function viewportScreenOrigin(view: Window): { x: number; y: number } {
  const firefox = view as Window & { mozInnerScreenX?: number; mozInnerScreenY?: number };
  const side = (view.outerWidth - view.innerWidth) / 2;
  return {
    x: firefox.mozInnerScreenX ?? view.screenX + side,
    y: firefox.mozInnerScreenY ?? view.screenY + view.outerHeight - view.innerHeight - side,
  };
}

/** Map between untransformed frame viewports. Separate windows use their screen origins, estimated where the
 *  browser omits its chrome insets, so placement can clamp to the visible edge nearest the trigger. */
export function rectBetweenViews(
  { x, y, width, height }: { x: number; y: number; width: number; height: number }, from: Window, to: Window,
): { x: number; y: number; width: number; height: number } {
  if (from === to) return { x, y, width, height };
  const source = viewportOrigin(from);
  const target = viewportOrigin(to);
  const a = source.root === target.root ? { x: 0, y: 0 } : viewportScreenOrigin(source.root);
  const b = source.root === target.root ? a : viewportScreenOrigin(target.root);
  return { x: x + source.x - target.x + a.x - b.x, y: y + source.y - target.y + a.y - b.y, width, height };
}

export function restoreMenuFocus(el: HTMLElement, from: Window, focus = () => el.focus()): void {
  const view = viewOf(el);
  if (view !== from && !el.ownerDocument.hasFocus()) view.focus();
  focus();
}

/** Go to a menu row's `href` in the window `el` is drawn in, resolved against `el`'s document: a menu may be drawn in
 *  another window than the script's. An `href` that does not parse goes nowhere. */
export function navigateMenuLink(el: Node, href: string): void {
  const view = viewOf(el);
  const url = URL.parse(href, el.ownerDocument?.baseURI ?? view.document.baseURI);
  if (!url) return;
  view.location.assign(url.href);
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
