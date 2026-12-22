import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { createMenuController, withLinks, type MenuController, type MenuEntry } from '@weasel-js/menu';
import { createEmitter } from '@weasel-js/registry';
import { focusedElementOf, pressedElementOf } from '@weasel-js/gestures';
import { useMenuHost } from '@weasel-js/routing/react';
import type { MenuHost, OpenMenu } from '@weasel-js/routing';
import { usePanelPlacement } from './usePanelPlacement';
import { MenuPanel } from './MenuPanel';
import { watchMenuKeys } from './useContextMenu';
import { useDismiss } from './useDismiss';
import { useMenuPortal } from './useMenuPortal';
import { MenuDraftsContext, MenuPartsContext } from './menuParts';
import { activeNear, focusIsNowhere } from '../../focusNear';
import { canReturnMenuFocus, isNode, navigateMenuLink, useViewEvent, viewOf } from './menuDom';

type PanelMenu = OpenMenu & { trigger?: Element };

const noop = () => () => {};
const nothing = () => null;

/** Draws the menu the nearest `<ActionsProvider>`'s host has open. Mount one per app. */
export function ContextMenuHost() {
  const host = useMenuHost();
  const open = useSyncExternalStore(host?.subscribe ?? noop, host?.current ?? nothing, host?.current ?? nothing);
  const at = useRef<HTMLSpanElement | null>(null);
  const ownershipRef = useRef<MenuOwnership>(() => false);
  useReturnFocus(host, at, ownershipRef);
  const { anchor, target } = useMenuPortal();
  useEffect(() => target ? watchMenuKeys(viewOf(target)) : undefined, [target]);
  return (
    <>
      {anchor}
      <span hidden ref={at} />
      {open && target && host && createPortal(<OpenPanels key={open.seq} open={open} close={host.close} ownershipRef={ownershipRef} />, target)}
    </>
  );
}

/** Remember what had focus when a menu opens from none, and give it back when the last one closes or the host goes
 *  with one open, unless focus has left the menu for something else meanwhile. Subscribes before any panel takes
 *  focus, so a menu already open then counts as opening from what has focus. `at` is an element on the host's page. */
function useReturnFocus(host: MenuHost | null, at: RefObject<Node | null>, ownershipRef: RefObject<MenuOwnership>): void {
  useLayoutEffect(() => {
    if (!host) return;
    const focused = (): Element | null => focusedElementOf((at.current?.ownerDocument ?? document).activeElement);
    let wasOpen = host.current() !== null;
    let returnTo: Element | null = wasOpen ? focused() : null;
    const giveBack = () => {
      const el = returnTo as HTMLElement | null;
      returnTo = null;
      if (el?.isConnected && canReturnMenuFocus(el.ownerDocument, ownershipRef.current)) el.focus?.();
    };
    const stop = host.subscribe(() => {
      const isOpen = host.current() !== null;
      if (isOpen && !wasOpen) returnTo = focused();
      if (!isOpen && wasOpen) giveBack();
      wasOpen = isOpen;
    });
    return () => {
      stop();
      if (wasOpen) giveBack();
    };
  }, [host, at, ownershipRef]);
}

type MenuOwnership = (target: Element | null) => boolean;

/** One open menu's panels, with the controller that runs them. What the host draws, and a bar's menu button.
 *  With `takeFocus` false a panel takes focus only once focus is already inside the menu.
 *  `labelledBy` names the element that labels the first panel,
 *  `inside` names extra targets that do not dismiss, `onEdge` hears Left or Right with nothing to open or close,
 *  and the armed `releasePointer` can press a row by releasing over it. */
export function OpenPanels({ open, close, takeFocus = true, labelledBy, inside, onEdge, ownershipRef, releasePointer = null }: {
  open: PanelMenu; close: () => void; takeFocus?: boolean; labelledBy?: string;
  inside?: (target: EventTarget | null) => boolean;
  onEdge?: (dir: -1 | 1) => void;
  releasePointer?: number | null;
  ownershipRef?: RefObject<MenuOwnership>;
}) {
  const [controller, setController] = useState<MenuController | null>(null);
  const edge = useRef(onEdge);
  const release = useRef(releasePointer);
  const latest = useRef({ open, close });
  useLayoutEffect(() => { edge.current = onEdge; latest.current = { open, close }; });
  // The menu's `seq` is a dependency so a new menu arms again with the same pointer; a redraw does not.
  useLayoutEffect(() => { release.current = releasePointer; }, [releasePointer, open.seq]);
  const disarm = useCallback((e: PointerEvent) => {
    if (release.current === (e.pointerId ?? 0)) release.current = null;
  }, []);
  const [drafts] = useState(() => createEmitter());
  // Each panel's answer to Enter or Space on a value row, by level.
  const [editors] = useState(() => new Map<number, (index: number) => void>());
  const rootPanel = useRef<HTMLElement | null>(null);
  const navigate = useCallback((href: string) => {
    if (rootPanel.current) navigateMenuLink(rootPanel.current, href);
  }, []);
  const drawn = useRef<readonly MenuEntry[] | null>(null);
  // One controller per menu, built where it is disposed, so StrictMode's rerun of this effect gets a live one.
  useLayoutEffect(() => {
    const { open: first } = latest.current;
    drawn.current = first.entries;
    const c = createMenuController({
      entries: withLinks(first.entries, navigate),
      highlightFirst: first.source === 'keyboard',
      beforeClose: () => drafts.emit(),
      onClose: () => latest.current.close(),
      onEdge: (dir) => edge.current?.(dir),
      onEdit: (level, index) => editors.get(level)?.(index),
    });
    setController(c);
    return () => {
      try { drafts.emit(); } finally { c.dispose(); }
    };
  }, [open.seq, drafts, editors, navigate]);
  // A redraw of the same menu hands its controller the new entries, so the highlight and fields' drafts carry over.
  useLayoutEffect(() => {
    if (!controller || drawn.current === open.entries) return;
    drawn.current = open.entries;
    controller.setEntries(withLinks(open.entries, navigate));
  }, [controller, open.entries, navigate]);
  return controller
    ? (
      <MenuDraftsContext.Provider value={drafts}>
        <Panels controller={controller} open={open} close={close} takeFocus={takeFocus} labelledBy={labelledBy} inside={inside} release={release} disarm={disarm} editors={editors} rootPanel={rootPanel} ownershipRef={ownershipRef} />
      </MenuDraftsContext.Provider>
    )
    : null;
}

function Panels({ controller, open, close, takeFocus, labelledBy, inside, release, disarm, editors, rootPanel, ownershipRef }: {
  controller: MenuController; open: PanelMenu; close: () => void; takeFocus: boolean; labelledBy: string | undefined;
  inside: ((target: EventTarget | null) => boolean) | undefined;
  release: { readonly current: number | null };
  /** Ends `release`'s arming. */
  disarm: (e: PointerEvent) => void;
  ownershipRef: RefObject<MenuOwnership> | undefined;
  rootPanel: RefObject<HTMLElement | null>;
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
  useLayoutEffect(() => {
    if (!ownershipRef) return;
    ownershipRef.current = inMenu;
    return () => { ownershipRef.current = () => false; };
  }, [ownershipRef, inMenu]);
  const isInside = useCallback((t: EventTarget | null) => inMenu(t) || inside?.(t) === true, [inMenu, inside]);
  const firstPanel = () => panels.current.get(0);
  useDismiss(isInside, close, firstPanel);
  // The first release anywhere disarms: one outside the menu as it starts, so a surface that consumes it still does,
  // and one over a row once the row has read it.
  useViewEvent(firstPanel, 'pointerup', (e) => { if (!inMenu(pressedElementOf(e))) disarm(e); }, { capture: true });
  useViewEvent(firstPanel, 'pointerup', disarm);
  useViewEvent(firstPanel, 'pointercancel', disarm, { capture: true });

  const rowId = (level: number) => `${idBase}-${level}-${stack[level]}`;
  usePanelPlacement(panels, stack, controller, open, rowId);

  const mounted = useRef(false);
  const focused = firstPanel() ? activeNear(firstPanel()) : null;
  const ownedFocus = inMenu(focused);
  const onPanel = focused !== null && [...panels.current.values()].includes(focused as HTMLElement);
  useLayoutEffect(() => {
    const deepest = panels.current.get(stack.length - 1);
    if (deepest && (
      (!mounted.current && takeFocus) || onPanel || (ownedFocus && focusIsNowhere(deepest))
    ) && activeNear(deepest) !== deepest) deepest.focus();
    mounted.current = true;
  });
  const path: string[] = [];
  return (
    <MenuPartsContext.Provider value={registerPart}>
      {stack.map((highlight, level) => {
        const parent = stack[level - 1];
        if (level > 0 && parent != null) path.push(controller.entriesAt(level - 1)[parent]!.key);
        return (
          <MenuPanel
            key={JSON.stringify(path)}
            controller={controller}
            level={level}
            dir={open.dir}
            entries={controller.entriesAt(level)}
            highlight={highlight}
            childOpen={stack.length > level + 1}
            idBase={idBase}
            labelledBy={level === 0 ? labelledBy : rowId(level - 1)}
            labelElement={level === 0 ? open.trigger : undefined}
            label={level === 0 && labelledBy === undefined ? open.label : undefined}
            releasePointer={release}
            close={close}
            register={(el) => {
              if (level === 0) rootPanel.current = el;
              if (el) panels.current.set(level, el); else panels.current.delete(level);
            }}
            editors={editors}
          />
        );
      })}
    </MenuPartsContext.Provider>
  );
}
