import { useCallback, useId, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactElement, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useLatest } from '@weasel-js/react';
import { pressedElementOf } from '@weasel-js/gestures';
import type { OpenMenu } from '@weasel-js/routing';
import type { MenuEntry, MenuSide } from '@weasel-js/menu';
import { OpenPanels, type MenuOwnership } from './ContextMenuHost';
import { focusBeside } from '../../createDomFocusScope';
import { menuUnder, type ButtonMenu } from './menuUnder';
import { useMenuPortal } from './useMenuPortal';
import { restoreMenuFocus, isNode, useViewEvent } from './menuDom';

/** What {@link useMenuTrigger} hands back. */
export interface MenuTrigger {
  /** Goes on the `<button>` that opens the menu. */
  button: RefObject<HTMLButtonElement | null>;
  /** Goes on the button too: it names the menu. */
  id: string;
  /** The menu is open. */
  open: boolean;
  /** Open `entries` under the button. With `silent` the panel takes focus only once focus is already inside it.
   *  With `side` it opens on that side of the button when it fits there. Returns false, opening nothing, for an empty list. */
  show: (entries: ReadonlyArray<MenuEntry>, source: OpenMenu['source'], silent?: boolean, side?: MenuSide) => boolean;
  /** Redraw the open menu with `entries`, keeping its highlight and what is half typed in it; an empty list closes it.
   *  Does nothing while none is open. */
  redraw: (entries: ReadonlyArray<MenuEntry>) => void;
  close: () => void;
  /** The button's `onPointerDown`: a primary press on the open button closes the menu. */
  press: (e: PointerEvent) => void;
  /** The button's `onClick`: opens `build()`, unless the press behind this click closed the menu, which stays closed.
   *  A click with no pointer under it came from the keyboard, which highlights the first row. */
  click: (e: MouseEvent, build: () => ReadonlyArray<MenuEntry>, side?: MenuSide) => void;
  /** A hidden marker the portal host is found from; render it beside the button. */
  anchor: ReactElement;
  /** The open menu's panels, in a portal; render it beside the button. */
  portal: ReactNode;
}

/** The opening logic of a button that opens a DOM menu: placement under the button, a press on the open button
 *  closing it for good, and focus coming back to the button when it closes. While `held`, as when the button is
 *  disabled, an open menu closes and none opens. A natively disabled button passes focus to the next tab stop
 *  in its root, or the previous one if there is no next stop. */
export function useMenuTrigger(portalContainer?: Element | null, held = false, entries?: readonly MenuEntry[]): MenuTrigger {
  const [open, setOpen] = useState<ButtonMenu | null>(null);
  const shouldClose = held || entries?.length === 0;
  if (open !== null && !shouldClose && entries !== undefined && entries !== open.entries) setOpen({ ...open, entries });
  // Opened silently: it takes focus only once the reader moves focus into it.
  const [quiet, setQuiet] = useState(false);
  const quietNow = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const seq = useRef(0);
  // The press on the open button that closed the menu: the click it leads to must not reopen it.
  const closedByPress = useRef(false);
  const { anchor, target } = useMenuPortal(portalContainer);
  const ownershipRef = useRef<MenuOwnership>(() => null);

  const close = useCallback(() => {
    setOpen(null);
    const el = button.current;
    if (!el) return;
    const disabled = el.matches(':disabled');
    const from = ownershipRef.current(quietNow.current || disabled);
    if (from) restoreMenuFocus(el, from, disabled ? () => focusBeside(el) : undefined);
  }, []);

  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- return focus before unmounting the open panels
    if (shouldClose && open !== null) close();
  }, [shouldClose, open, close]);

  const heldNow = useLatest(held);
  const show = useCallback((entries: ReadonlyArray<MenuEntry>, source: OpenMenu['source'], silent = false, side?: MenuSide): boolean => {
    if (entries.length === 0 || heldNow.current) return false;
    setOpen(menuUnder(button.current!, entries, source, ++seq.current, side));
    quietNow.current = silent;
    setQuiet(silent);
    return true;
  }, [heldNow]);

  const isOpen = useLatest(open !== null);
  const redraw = useCallback((next: ReadonlyArray<MenuEntry>) => {
    if (!isOpen.current) return;
    if (next.length === 0) close();
    else setOpen((o) => o && { ...o, entries: next });
  }, [isOpen, close]);

  const inside = useCallback((t: EventTarget | null) => isNode(t) && button.current?.contains(t) === true, []);

  // A press that lands elsewhere will not click the button, so it cancels what an earlier one left.
  useViewEvent(() => button.current, 'pointerdown', (e) => { if (!inside(pressedElementOf(e))) closedByPress.current = false; }, { capture: true });
  const press = useCallback((e: PointerEvent) => {
    // Only a primary press toggles, as a menu bar title's does; a secondary one is the browser's.
    if (e.button !== 0) return;
    closedByPress.current = isOpen.current;
    if (isOpen.current) close();
  }, [isOpen, close]);

  const click = useCallback((e: MouseEvent, build: () => ReadonlyArray<MenuEntry>, side?: MenuSide) => {
    const swallow = closedByPress.current && e.detail !== 0;
    closedByPress.current = false;
    if (!swallow && !heldNow.current) show(build(), e.detail === 0 ? 'keyboard' : 'pointer', false, side);
  }, [heldNow, show]);

  const portal = open && target
    ? createPortal(<OpenPanels key={open.seq} open={open} close={close} takeFocus={!quiet} labelledBy={id} inside={inside} ownershipRef={ownershipRef} />, target)
    : null;
  return { button, id, open: open !== null, show, redraw, close, press, click, anchor, portal };
}
