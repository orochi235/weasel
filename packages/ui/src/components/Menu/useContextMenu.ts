import { useCallback, useEffect } from 'react';
import type { MouseEvent } from 'react';
import { useMenuHost } from '@weasel-js/routing/react';

/** An `onContextMenu` handler that opens menu `menu` at the pointer, with `params` passed to
 *  every item; one raised by Shift+F10 or the ContextMenu key opens with its first row highlighted. A gesture an element
 *  inside already handled, its default prevented, opens nothing. Selecting what was clicked stays the caller's job. The handler changes identity
 *  with `params`, so memoize an object built inline. */
export function useContextMenu(
  menu: string,
  opts: { params?: Record<string, unknown> } = {},
): (e: MouseEvent) => void {
  const host = useMenuHost();
  const { params } = opts;
  useEffect(watchMenuKeys, []);
  return useCallback((e: MouseEvent) => {
    if (!host || e.defaultPrevented) return;
    const source = fromKeyboard(e.nativeEvent) ? 'keyboard' : 'pointer';
    if (host.open({ menu, client: { x: e.clientX, y: e.clientY }, params, source })) e.preventDefault();
  }, [host, menu, params]);
}

let watching = false;
let menuKeyDown = false;
let fromMenuKey = false;

/** Start noting whether the last press was Shift+F10 or the ContextMenu key, for {@link fromKeyboard} in a browser
 *  whose `contextmenu` says nothing of its source. Each `contextmenu` takes the note, so a later one raised some other
 *  way reads as the pointer's. Idempotent; a component reading `fromKeyboard` calls it on mount. */
export function watchMenuKeys(): void {
  if (watching || typeof window === 'undefined') return;
  watching = true;
  window.addEventListener('keydown', (e) => {
    menuKeyDown = e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey);
  }, true);
  window.addEventListener('pointerdown', () => { menuKeyDown = false; }, true);
  window.addEventListener('contextmenu', () => {
    fromMenuKey = menuKeyDown;
    menuKeyDown = false;
  }, true);
}

/** Whether a `contextmenu` came from Shift+F10 or the ContextMenu key: Chromium fires it as a pointer event of no
 *  pointer type, Firefox marks its input source as the keyboard (6), and WebKit, whose plain mouse event says neither,
 *  follows the last press {@link watchMenuKeys} saw. */
export function fromKeyboard(e: Event): boolean {
  const n = e as Event & { pointerType?: string; mozInputSource?: number };
  if ('pointerType' in n || 'mozInputSource' in n) return n.pointerType === '' || n.mozInputSource === 6;
  return fromMenuKey;
}
