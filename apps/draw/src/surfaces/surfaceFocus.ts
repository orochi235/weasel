import { relayRef } from '@weasel-js/react';
import { useCallback, useEffect, useRef, type Ref, type RefCallback } from 'react';

/** How long a switch's request waits for the asset's new surface to mount before it lapses. */
const REQUEST_MS = 250;

let wanted: { id: string; lapse: ReturnType<typeof setTimeout> } | null = null;

/** Ask the surface asset `id` next mounts on to take focus, once: what a switch command does, since the surface it
 *  left, and the menu it was chosen from, take focus with them. Preferences make no request. */
export function requestSurfaceFocus(id: string): void {
  if (wanted) clearTimeout(wanted.lapse);
  const request = { id, lapse: setTimeout(() => { if (wanted === request) wanted = null; }, REQUEST_MS) };
  wanted = request;
}

/** Whether focus went with what a switch took away: to the page, out of the document, or still in a closing menu. */
function focusLost(doc: Document): boolean {
  const at = doc.activeElement;
  return at === null || at === doc.body || !at.isConnected || at.closest('[role="menu"]') !== null;
}

const TAB_STOP = [
  '[tabindex]:not([tabindex="-1"])', 'button:not([tabindex]):not([disabled])', 'input:not([tabindex]):not([disabled])',
  'select:not([tabindex]):not([disabled])', 'textarea:not([tabindex]):not([disabled])', 'a[href]:not([tabindex])',
].join(', ');

/** The first element in `root` the Tab key stops at, or null. */
export const firstTabStop = (root: Element): HTMLElement | null => root.querySelector<HTMLElement>(TAB_STOP);

/**
 * A ref for the element of the surface asset `id` is drawn on, which takes a pending {@link requestSurfaceFocus} for
 * `id` once the element is in the document: it focuses what `pick` finds there, else the first tab stop. Focus that has
 * already landed somewhere of the reader's is left there. The element is also handed to `forward`.
 */
export function useSurfaceFocus<T extends Element>(
  id: string, forward?: Ref<T>, pick: (root: Element) => HTMLElement | null = firstTabStop,
): RefCallback<T> {
  const el = useRef<T | null>(null);
  useEffect(() => {
    if (wanted?.id !== id) return;
    const root = el.current;
    if (!root?.isConnected) return;
    clearTimeout(wanted.lapse);
    wanted = null;
    if (!focusLost(root.ownerDocument)) return;
    (pick(root) ?? firstTabStop(root))?.focus();
  });
  return useCallback((node: T | null) => {
    el.current = node;
    return relayRef(forward, node, () => { el.current = null; });
  }, [forward]);
}
