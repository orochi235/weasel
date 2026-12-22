import { useCallback, useId, useRef, useState, type MouseEvent, type PointerEvent, type ReactElement, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { useLatest } from '@weasel-js/react';
import { pressedElementOf } from '@weasel-js/gestures';
import type { OpenMenu } from '@weasel-js/routing';
import type { MenuEntry, MenuSide } from '@weasel-js/menu';
import { OpenPanels } from './ContextMenuHost';
import { MENU_PART_OF } from './menuParts';
import { menuUnder } from './menuUnder';
import { useMenuPortal } from './useMenuPortal';
import { activeNear } from '../../focusNear';
import { byIdNear, isNode, useViewEvent } from './menuDom';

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
 *  disabled, an open menu closes and none opens. */
export function useMenuTrigger(portalContainer?: Element | null, held = false, entries?: readonly MenuEntry[]): MenuTrigger {
  const [open, setOpen] = useState<OpenMenu | null>(null);
  if (open !== null) {
    if (held) setOpen(null);
    else if (entries !== undefined && entries !== open.entries) setOpen({ ...open, entries });
  }
  // Opened silently: it takes focus only once the reader moves focus into it.
  const [quiet, setQuiet] = useState(false);
  const quietNow = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();
  const seq = useRef(0);
  // The press on the open button that closed the menu: the click it leads to must not reopen it.
  const closedByPress = useRef(false);
  const { anchor, target } = useMenuPortal(portalContainer);
  const portalAt = useLatest(target);

  const close = useCallback(() => {
    setOpen(null);
    if (!quietNow.current || inMenuOf(activeNear(portalAt.current), id)) button.current?.focus();
  }, [id, portalAt]);

  const heldNow = useLatest(held);
  const show = useCallback((entries: ReadonlyArray<MenuEntry>, source: OpenMenu['source'], silent = false, side?: MenuSide): boolean => {
    if (entries.length === 0 || heldNow.current) return false;
    setOpen(menuUnder(button.current!, entries, source, ++seq.current, side));
    quietNow.current = silent;
    setQuiet(silent);
    return true;
  }, [heldNow]);

  const inside = useCallback((t: EventTarget | null) => isNode(t) && button.current?.contains(t) === true, []);
  const isOpen = useLatest(open !== null);

  // A press that lands elsewhere will not click the button, so it cancels what an earlier one left.
  useViewEvent(() => button.current, 'pointerdown', (e) => { if (!inside(pressedElementOf(e))) closedByPress.current = false; }, { capture: true });
  // An open menu follows its button as anything scrolls it.
  useViewEvent(() => button.current, 'scroll', () => setOpen((was) => (was ? remeasured(was, button.current) : was)), {
    capture: true, passive: true, enabled: open !== null,
  });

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
    ? createPortal(<OpenPanels key={open.seq} open={open} close={close} takeFocus={!quiet} labelledBy={id} inside={inside} />, target)
    : null;
  return { button, id, open: open !== null, show, close, press, click, anchor, portal };
}

/** `menu` placed against where `el` is now, or `menu` itself when `el` has not moved. */
function remeasured(menu: OpenMenu, el: Element | null): OpenMenu {
  if (!el) return menu;
  const next = menuUnder(el, menu.entries, menu.source, menu.seq, menu.side);
  const [a, b] = [menu.under, next.under];
  return a && b && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height ? menu : next;
}

/** Whether `el` is inside the menu `labelId` names, directly, through the rows its submenus hang from, or through
 *  a part a row opens, such as a color row's picker. */
function inMenuOf(el: Element | null, labelId: string): boolean {
  const row = el?.closest(`[${MENU_PART_OF}]`)?.getAttribute(MENU_PART_OF);
  let menu = (row ? byIdNear(el, row) : el)?.closest('[role="menu"]') ?? null;
  while (menu) {
    const by = menu.getAttribute('aria-labelledby');
    if (by === labelId) return true;
    const parent = (by ? byIdNear(menu, by) : null)?.closest('[role="menu"]') ?? null;
    menu = parent === menu ? null : parent;
  }
  return false;
}
