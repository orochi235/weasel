import { useEffect, useLayoutEffect, useMemo, useRef, type FocusEvent } from 'react';
import { isElement } from '@weasel-js/gestures';

/** An element held by a ref: the menubar, or the wrapper its menus' panels portal into. */
type Holder = { readonly current: HTMLElement | null };

/**
 * Where focus goes as a menu bar is entered and left. What had focus before the bar is remembered when a title
 * takes focus from outside or a menu opens with focus outside, and is given back when the bar is left: on Escape
 * from a title with no menu open, and when a menu closes any way but Escape, which lands on its title instead.
 * `open` says a menu is open, so one gone with focus inside it, closed by no `close`, still hands focus back.
 */
export function useMenuBarFocus(bar: Holder, panels: Holder, open: boolean) {
  const returnTo = useRef<HTMLElement | null>(null);
  // True only while an Escape keydown is being handled; read when a menu closes.
  const escaped = useRef(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      escaped.current = true;
      clearTimeout(timer);
      // A task, not a microtask: a native event runs microtasks between listeners, before the menu sees the key.
      timer = setTimeout(() => { escaped.current = false; });
    };
    const win = bar.current?.ownerDocument.defaultView ?? window;
    win.addEventListener('keydown', key, true);
    return () => {
      win.removeEventListener('keydown', key, true);
      clearTimeout(timer);
    };
  }, [bar]);

  // Reads only refs, so it is built once and its functions are stable.
  const moves = useMemo(() => focusMoves(bar, panels, returnTo, escaped), [bar, panels]);
  useFocusBackOnClose(bar, open, moves.leave);
  return moves;
}

function focusMoves(
  bar: Holder,
  panels: Holder,
  returnTo: { current: HTMLElement | null },
  escaped: { readonly current: boolean },
) {
  const outside = (el: Element) => !bar.current?.contains(el) && !panels.current?.contains(el);
  // The bar's own document, which a same-origin popout makes another window's; its elements fail `instanceof` here.
  const doc = () => bar.current?.ownerDocument ?? document;
  const remember = (el: Element | null) => {
    returnTo.current = isElement(el) && el !== el.ownerDocument.body && 'focus' in el ? el as HTMLElement : null;
  };

  const leave = (from: HTMLElement | null) => {
    const back = returnTo.current;
    returnTo.current = null;
    if (back?.isConnected) back.focus();
    else from?.blur();
  };

  return {
    /** Goes on the menubar element: a title taking focus from outside the bar and its menus. Focus arriving from
     *  nowhere, as when the window is refocused, keeps what was remembered. */
    onFocus: (e: FocusEvent) => {
      const from = e.relatedTarget;
      if (isElement(from) && outside(from)) remember(from);
    },
    /** A menu is opening, and will take focus. */
    opening: () => {
      const el = doc().activeElement;
      if (!el || outside(el)) remember(el);
    },
    leave,
    /** A menu has closed: if focus was in it, Escape puts it on the title and anything else leaves the bar. */
    closed: (title: HTMLElement | undefined) => {
      const el = doc().activeElement;
      if (!el || !panels.current?.contains(el)) return;
      if (escaped.current) title?.focus();
      else leave(el as HTMLElement);
    },
  };
}

/** A menu gone with focus inside it, which leaves focus on the page, hands it back as leaving the bar does: for a
 *  menu closed by its title turning disabled or hidden, which no `close` saw. */
function useFocusBackOnClose(bar: Holder, open: boolean, leave: (from: HTMLElement | null) => void): void {
  const wasOpen = useRef(false);
  useLayoutEffect(() => {
    const was = wasOpen.current;
    wasOpen.current = open;
    const doc = bar.current?.ownerDocument ?? document;
    const at = doc.activeElement;
    if (was && !open && (at === null || at === doc.body)) leave(null);
  });
}
