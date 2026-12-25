import { useCallback, type RefCallback } from 'react';
import { createHolds } from '@weasel-js/registry';
import type { MouseEvent } from 'react';
import { isNode, viewOf } from './menuDom';
import { inlineDirection } from '../../useRovingTabIndex';
import { useMenuHost } from '@weasel-js/routing/react';

/** Attach `ref` to the trigger or an ancestor in its window. The `onContextMenu` handler opens `menu` at the pointer, with `params` passed to
 *  every item, and over them the `params` a call names, for a menu opened on one of several targets; one raised by Shift+F10 or the ContextMenu key opens with its first row highlighted. A gesture an element
 *  inside already handled, its default prevented, opens nothing, and so does one React bubbles up from a portal, outside the element in
 *  the document, which keeps its native menu. Selecting what was clicked stays the caller's job. The handler changes identity
 *  with `params`, so memoize an object built inline. */
export function useContextMenu(
  menu: string,
  opts: { params?: Record<string, unknown> } = {},
): { ref: RefCallback<Element>; onContextMenu: (e: MouseEvent, params?: Record<string, unknown>) => void } {
  const host = useMenuHost();
  const { params } = opts;
  const ref = useCallback<RefCallback<Element>>((el) => {
    return el ? watchMenuKeys(viewOf(el)) : undefined;
  }, []);
  const onContextMenu = useCallback((e: MouseEvent, own?: Record<string, unknown>) => {
    if (!host || e.defaultPrevented) return;
    if (!isNode(e.target) || !e.currentTarget.contains(e.target)) return;
    const source = fromKeyboard(e.nativeEvent) ? 'keyboard' : 'pointer';
    const all = own === undefined ? params : { ...params, ...own };
    if (host.open({ menu, client: { x: e.clientX, y: e.clientY }, params: all, source, dir: inlineDirection(e.currentTarget), from: e.currentTarget })) e.preventDefault();
  }, [host, menu, params]);
  return { ref, onContextMenu };
}

const watched = createHolds<Window>(startMenuKeyWatch);
const keyboardMenus = new WeakSet<Event>();

/** Start noting whether the last press was Shift+F10 or the ContextMenu key, for {@link fromKeyboard} in a browser
 *  whose `contextmenu` says nothing of its source. Each `contextmenu` takes the note, so a later one raised some other
 *  way reads as the pointer's. Shared by the components watching the same window. */
export function watchMenuKeys(view: Window | undefined = typeof window === 'undefined' ? undefined : window): () => void {
  return view ? watched.hold(view) : () => {};
}

function startMenuKeyWatch(view: Window): () => void {
  let menuKeyDown = false;
  const keydown = (e: KeyboardEvent) => {
    menuKeyDown = e.key === 'ContextMenu' || (e.key === 'F10' && e.shiftKey);
  };
  const pointerdown = () => { menuKeyDown = false; };
  const contextmenu = (e: Event) => {
    if (menuKeyDown) keyboardMenus.add(e);
    menuKeyDown = false;
  };
  view.addEventListener('keydown', keydown, true);
  view.addEventListener('pointerdown', pointerdown, true);
  view.addEventListener('contextmenu', contextmenu, true);
  return () => {
    view.removeEventListener('keydown', keydown, true);
    view.removeEventListener('pointerdown', pointerdown, true);
    view.removeEventListener('contextmenu', contextmenu, true);
  };
}

/** Whether a `contextmenu` came from Shift+F10 or the ContextMenu key: Chromium fires it as a pointer event of no
 *  pointer type, Firefox marks its input source as the keyboard (6), and WebKit, whose plain mouse event says neither,
 *  follows the last press {@link watchMenuKeys} saw. */
export function fromKeyboard(e: Event): boolean {
  const n = e as Event & { pointerType?: string; mozInputSource?: number };
  if ('pointerType' in n || 'mozInputSource' in n) return n.pointerType === '' || n.mozInputSource === 6;
  return keyboardMenus.has(e);
}
