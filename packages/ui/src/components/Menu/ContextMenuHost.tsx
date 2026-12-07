import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { createMenuController, withLinks, type MenuController, type MenuEntry, type MenuRect } from '@weasel-js/menu';
import { createEmitter } from '@weasel-js/registry';
import { pressedElementOf } from '@weasel-js/gestures';
import { useMenuHost } from '@weasel-js/routing/react';
import type { MenuHost, OpenMenu } from '@weasel-js/routing';
import { MenuPanel } from './MenuPanel';
import { useDismiss } from './useDismiss';
import { useMenuPortal } from './useMenuPortal';
import { MENU_PART_OF, MenuDraftsContext, MenuPartsContext } from './menuParts';
import { activeNear, byIdNear, isNode, useViewEvent } from './menuDom';

const noop = () => () => {};
const nothing = () => null;
const linked = (entries: readonly MenuEntry[]) => withLinks(entries, (href) => window.location.assign(href));

/** Draws the menu the nearest `<ActionsProvider>`'s host has open. Mount one per app. */
export function ContextMenuHost() {
  const host = useMenuHost();
  const open = useSyncExternalStore(host?.subscribe ?? noop, host?.current ?? nothing, host?.current ?? nothing);
  useReturnFocus(host);
  const { anchor, target } = useMenuPortal();
  return (
    <>
      {anchor}
      {open && target && host && createPortal(<OpenPanels key={open.seq} open={open} close={host.close} />, target)}
    </>
  );
}

/** Remember what had focus when a menu opens from none, and give it back when the last one closes or the host goes
 *  with one open, unless focus has left the menu for something else meanwhile. Subscribes before any panel takes
 *  focus, so a menu already open then counts as opening from what has focus. */
function useReturnFocus(host: MenuHost | null): void {
  useLayoutEffect(() => {
    if (!host) return;
    let wasOpen = host.current() !== null;
    let returnTo: Element | null = wasOpen ? document.activeElement : null;
    const giveBack = () => {
      const el = returnTo as HTMLElement | null;
      returnTo = null;
      if (el?.isConnected && menuHasFocus(el.ownerDocument)) el.focus?.();
    };
    const stop = host.subscribe(() => {
      const isOpen = host.current() !== null;
      if (isOpen && !wasOpen) returnTo = document.activeElement;
      if (!isOpen && wasOpen) giveBack();
      wasOpen = isOpen;
    });
    return () => {
      stop();
      if (wasOpen) giveBack();
    };
  }, [host]);
}

/** Whether focus in `doc` is the menu's to give back: on a menu, a part a row opens, or nowhere. */
function menuHasFocus(doc: Document): boolean {
  const at = doc.activeElement;
  return at === null || at === doc.body || at.closest(`[role="menu"], [${MENU_PART_OF}]`) !== null;
}

/** One open menu's panels, with the controller that runs them. What the host draws, and a bar's menu button.
 *  With `takeFocus` false a panel takes focus only once focus is already inside the menu.
 *  `labelledBy` names the element that labels the first panel,
 *  `inside` names extra targets that do not dismiss, `onEdge` hears Left or Right with nothing to open or close,
 *  and while `releaseRuns` is true a pointerup over a row presses it, until the first pointerup anywhere. */
export function OpenPanels({ open, close, takeFocus = true, labelledBy, inside, onEdge, releaseRuns = false }: {
  open: OpenMenu; close: () => void; takeFocus?: boolean; labelledBy?: string;
  inside?: (target: EventTarget | null) => boolean;
  onEdge?: (dir: -1 | 1) => void;
  releaseRuns?: boolean;
}) {
  const [controller, setController] = useState<MenuController | null>(null);
  const edge = useRef(onEdge);
  const release = useRef(releaseRuns);
  const latest = useRef({ open, close });
  useLayoutEffect(() => { edge.current = onEdge; latest.current = { open, close }; });
  // The menu's `seq` is a dependency so a new menu arms again while the prop stays true; a redraw does not.
  useLayoutEffect(() => { release.current = releaseRuns; }, [releaseRuns, open.seq]);
  const disarm = useCallback(() => { release.current = false; }, []);
  const [drafts] = useState(() => createEmitter());
  // Each panel's answer to Enter or Space on a value row, by level.
  const [editors] = useState(() => new Map<number, (index: number) => void>());
  const drawn = useRef<readonly MenuEntry[] | null>(null);
  // One controller per menu, built where it is disposed, so StrictMode's rerun of this effect gets a live one.
  useLayoutEffect(() => {
    const { open: first } = latest.current;
    drawn.current = first.entries;
    const c = createMenuController({
      entries: linked(first.entries),
      highlightFirst: first.source === 'keyboard',
      beforeClose: () => drafts.emit(),
      onClose: () => latest.current.close(),
      onEdge: (dir) => edge.current?.(dir),
      onEdit: (level, index) => editors.get(level)?.(index),
    });
    setController(c);
    return () => {
      drafts.emit();
      c.dispose();
    };
  }, [open.seq, drafts, editors]);
  // A redraw of the same menu hands its controller the new entries, so the highlight and fields' drafts carry over.
  useLayoutEffect(() => {
    if (!controller || drawn.current === open.entries) return;
    drawn.current = open.entries;
    controller.setEntries(linked(open.entries));
  }, [controller, open.entries]);
  return controller
    ? (
      <MenuDraftsContext.Provider value={drafts}>
        <Panels controller={controller} open={open} close={close} takeFocus={takeFocus} labelledBy={labelledBy} inside={inside} release={release} disarm={disarm} editors={editors} />
      </MenuDraftsContext.Provider>
    )
    : null;
}

function Panels({ controller, open, close, takeFocus, labelledBy, inside, release, disarm, editors }: {
  controller: MenuController; open: OpenMenu; close: () => void; takeFocus: boolean; labelledBy: string | undefined;
  inside: ((target: EventTarget | null) => boolean) | undefined;
  release: { readonly current: boolean };
  /** Ends `release`'s arming. */
  disarm: () => void;
  editors: Map<number, (index: number) => void>;
}) {
  const idBase = useId();
  const panels = useRef(new Map<number, HTMLElement>());
  const parts = useRef(new Map<string, HTMLElement>());
  const registerPart = useCallback((key: string, el: HTMLElement | null) => {
    if (el) parts.current.set(key, el); else parts.current.delete(key);
  }, []);
  const stack = useSyncExternalStore(controller.subscribe, controller.stack, controller.stack);
  const inMenu = useCallback(
    (t: EventTarget | null) =>
      isNode(t) && [...panels.current.values(), ...parts.current.values()].some((el) => el.contains(t)),
    [],
  );
  // In a panel this render keeps, or a part: a field in a submenu this render closes goes with it.
  const staysInMenu = (t: Element | null) => isNode(t) && [
    ...[...panels.current].filter(([l]) => l < stack.length).map(([, el]) => el), ...parts.current.values(),
  ].some((el) => el.contains(t));
  const isInside = useCallback((t: EventTarget | null) => inMenu(t) || inside?.(t) === true, [inMenu, inside]);
  const firstPanel = () => panels.current.get(0);
  useDismiss(isInside, close, firstPanel);
  // The first release anywhere disarms: one outside the menu as it starts, so a surface that consumes it still does,
  // and one over a row once the row has read it.
  useViewEvent(firstPanel, 'pointerup', (e) => { if (!inMenu(pressedElementOf(e))) disarm(); }, { capture: true });
  useViewEvent(firstPanel, 'pointerup', disarm);
  useViewEvent(firstPanel, 'pointercancel', disarm, { capture: true });

  const root = useMemo(() => (open.under ? { client: open.client, under: open.under, ...(open.side ? { side: open.side } : {}) } : { client: open.client }), [open]);
  // Focus on a panel moves on to the deepest one; focus in a row's field or picker stays put, so an edit survives,
  // unless the panel holding it closes.
  const focused = typeof document === 'undefined' ? null : activeNear(panels.current.get(0));
  const onPanel = focused !== null && [...panels.current.values()].includes(focused as HTMLElement);
  const focusable = onPanel || (inMenu(focused) ? !staysInMenu(focused) : takeFocus);
  const rowId = (level: number) => `${idBase}-${level}-${stack[level]}`;
  // Null for a row scrolled wholly out of its panel's box, which leaves a submenu nothing to hang from.
  const rowRect = (level: number): MenuRect | null => {
    const box = panels.current.get(level);
    const el = stack[level] == null ? null : byIdNear(box, rowId(level));
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const b = box?.getBoundingClientRect();
    if (b && b.height > 0 && (r.bottom <= b.top || r.top >= b.bottom)) return null;
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  };

  return (
    <MenuPartsContext.Provider value={registerPart}>
      {stack.map((highlight, level) => (
        <MenuPanel
          // A submenu panel remounts, and so re-places itself, when the row it hangs from changes.
          key={level === 0 ? 'root' : `${level}:${stack[level - 1]}`}
          controller={controller}
          level={level}
          entries={controller.entriesAt(level)}
          highlight={highlight}
          childOpen={stack.length > level + 1}
          idBase={idBase}
          labelledBy={level === 0 ? labelledBy : rowId(level - 1)}
          anchor={level === 0 ? root : null}
          parentRow={() => (level === 0 ? null : rowRect(level - 1))}
          focus={focusable && level === stack.length - 1}
          releaseRuns={release}
          close={close}
          register={(el) => { if (el) panels.current.set(level, el); else panels.current.delete(level); }}
          editors={editors}
        />
      ))}
    </MenuPartsContext.Provider>
  );
}
