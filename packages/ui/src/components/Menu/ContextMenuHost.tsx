import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { createMenuController, withLinks, type MenuController, type MenuEntry } from '@weasel-js/menu';
import { createEmitter } from '@weasel-js/registry';
import { focusedElementOf } from '@weasel-js/gestures';
import { useMenuHost } from '@weasel-js/routing/react';
import type { MenuHost, OpenMenu } from '@weasel-js/routing';
import { usePanelPlacement } from './usePanelPlacement';
import { MenuPanel } from './MenuPanel';
import { observeMenuInput } from './observeMenuInput';
import { useDismiss } from './useDismiss';
import { useMenuPortal } from './useMenuPortal';
import { MENU_FIELD, MenuDraftsContext, MenuPartsContext } from './menuParts';
import { activeNear, focusIsNowhere } from '../../focusNear';
import { restoreMenuFocus, isNode, navigateMenuLink, useViewEvent, viewOf } from './menuDom';

type PanelMenu = OpenMenu & { trigger?: Element };

const noop = () => () => {};
const nothing = () => null;

/** Draws the menu the nearest `<ActionsProvider>`'s host has open. Mount one per app. */
export function ContextMenuHost() {
  const host = useMenuHost();
  const open = useSyncExternalStore(host?.subscribe ?? noop, host?.current ?? nothing, host?.current ?? nothing);
  const at = useRef<HTMLSpanElement | null>(null);
  const ownershipRef = useRef<MenuOwnership>(() => null);
  useReturnFocus(host, at, ownershipRef);
  const { anchor, target } = useMenuPortal();
  return (
    <>
      {anchor}
      <span hidden ref={at} />
      {open && target && host && createPortal(<OpenPanels key={open.seq} open={open} close={host.close} owner={at} ownershipRef={ownershipRef} />, target)}
    </>
  );
}

/** Remember what had focus when a menu opens from none, and give it back when the last one closes or the host goes
 *  with one open, unless focus has left the menu for something else meanwhile. Subscribes before any panel takes
 *  focus, so a menu already open then counts as opening from what has focus. `at` is an element on the host's page. */
function useReturnFocus(host: MenuHost | null, at: RefObject<Node | null>, ownershipRef: RefObject<MenuOwnership>): void {
  useLayoutEffect(() => {
    if (!host) return;
    const focused = (): Element | null => focusedElementOf(activeNear(at.current) ?? (at.current?.ownerDocument ?? document).activeElement);
    let wasOpen = host.current() !== null;
    let returnTo: Element | null = wasOpen ? focused() : null;
    const giveBack = () => {
      const el = returnTo as HTMLElement | null;
      returnTo = null;
      const from = ownershipRef.current();
      if (el?.isConnected && from) restoreMenuFocus(el, from);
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

export type MenuOwnership = (quiet?: boolean) => Window | null;

/** One open menu's panels, with the controller that runs them. What the host draws, and a bar's menu button.
 *  With `takeFocus` false a panel takes focus only once focus is already inside the menu.
 *  `labelledBy` names the element that labels the first panel,
 *  `inside` names extra targets that do not dismiss, `onEdge` hears Left or Right with nothing to open or close,
 *  and the armed `releasePointer` can press a row by releasing over it. */
export function OpenPanels({ open, close, takeFocus = true, labelledBy, inside, onEdge, ownershipRef, owner, onDisarm, releasePointer = null }: {
  open: PanelMenu; close: () => void; takeFocus?: boolean; labelledBy?: string;
  inside?: (target: EventTarget | null) => boolean;
  onEdge?: (dir: -1 | 1) => void;
  releasePointer?: number | null | { readonly current: number | null };
  onDisarm?: (pointerId: number) => void;
  ownershipRef?: RefObject<MenuOwnership>;
  owner?: RefObject<Element | null>;
}) {
  const [controller, setController] = useState<MenuController | null>(null);
  const edge = useRef(onEdge);
  const localRelease = useRef<number | null>(null);
  const release = typeof releasePointer === 'object' && releasePointer !== null ? releasePointer : localRelease;
  const latest = useRef({ open, close });
  useLayoutEffect(() => { edge.current = onEdge; latest.current = { open, close }; });
  // The menu's `seq` is a dependency so a new menu arms again with the same pointer; a redraw does not.
  useLayoutEffect(() => { localRelease.current = typeof releasePointer === 'number' ? releasePointer : null; }, [releasePointer, open.seq]);
  const disarm = useCallback((e: PointerEvent) => {
    const id = e.pointerId ?? 0;
    if (onDisarm) onDisarm(id);
    else if (localRelease.current === id) localRelease.current = null;
  }, [onDisarm]);
  const [drafts] = useState(() => createEmitter());
  // Each panel's answer to Enter or Space on a value row, by level.
  const [editors] = useState(() => new Map<number, (index: number) => void>());
  const rootPanel = useRef<HTMLElement | null>(null);
  // The last root panel drawn, kept past its unmount: a link row closes the menu before it runs, and an action that
  // flushes React commits that close, so the window to navigate is read from the panel the menu had.
  const linkFrom = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => { if (rootPanel.current) linkFrom.current = rootPanel.current; });
  const navigate = useCallback((href: string) => {
    const from = rootPanel.current ?? linkFrom.current;
    if (from) navigateMenuLink(from, href);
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
        <Panels controller={controller} open={open} close={close} takeFocus={takeFocus} labelledBy={labelledBy} inside={inside} release={release} disarm={disarm} editors={editors} rootPanel={rootPanel} owner={owner} ownershipRef={ownershipRef} />
      </MenuDraftsContext.Provider>
    )
    : null;
}

function Panels({ controller, open, close, takeFocus, labelledBy, inside, release, disarm, editors, rootPanel, owner, ownershipRef }: {
  controller: MenuController; open: PanelMenu; close: () => void; takeFocus: boolean; labelledBy: string | undefined;
  inside: ((target: EventTarget | null) => boolean) | undefined;
  release: { readonly current: number | null };
  /** Ends `release`'s arming. */
  disarm: (e: PointerEvent) => void;
  ownershipRef: RefObject<MenuOwnership> | undefined;
  owner: RefObject<Element | null> | undefined;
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
    ownershipRef.current = (quiet = false) => {
      for (const el of [...panels.current.values(), ...parts.current.values()]) {
        if (el.contains(activeNear(el))) return viewOf(el);
      }
      const panel = panels.current.get(0);
      return panel && !quiet && focusIsNowhere(panel) ? viewOf(panel) : null;
    };
    return () => { ownershipRef.current = () => null; };
  }, [ownershipRef]);
  const isInside = useCallback((t: EventTarget | null) => inMenu(t) || inside?.(t) === true, [inMenu, inside]);
  const firstPanel = () => panels.current.get(0);
  // The element the menu was raised on, whose window a press closes it from or releases its pointer in.
  const raisedOn = open.trigger ?? open.from;
  useDismiss(isInside, close, firstPanel, () => raisedOn ?? owner?.current);
  useEffect(() => {
    const panel = rootPanel.current;
    const elements = [panel, raisedOn ?? owner?.current];
    const stopUp = observeMenuInput(elements, 'pointerup', (e, target) => {
      if (!inMenu(target)) disarm(e);
    });
    const stopCancel = observeMenuInput(elements, 'pointercancel', disarm);
    return () => {
      stopUp();
      stopCancel();
    };
  }, [rootPanel, raisedOn, owner, inMenu, disarm]);
  useViewEvent(firstPanel, 'pointerup', disarm);

  const rowId = (level: number) => `${idBase}-${level}-${stack[level]}`;
  usePanelPlacement(panels, stack, controller, open, rowId);

  const mounted = useRef(false);
  const focused = firstPanel() ? activeNear(firstPanel()) : null;
  const ownedFocus = inMenu(focused);
  const onPanel = focused !== null && [...panels.current.values()].includes(focused as HTMLElement);
  useLayoutEffect(() => {
    const deepest = panels.current.get(stack.length - 1);
    if (deepest && (
      (!mounted.current && takeFocus) || onPanel || (ownedFocus && (focusIsNowhere(deepest) || inDisabledField(deepest)))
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

/** Whether focus near `el` is in a menu field the redraw just disabled. The browser drops focus from it with no blur,
 *  some leaving `activeElement` on it, so it counts as focus lost, and the panel takes it back in the same commit. */
function inDisabledField(el: HTMLElement): boolean {
  const at = activeNear(el);
  return at !== null && at.matches(MENU_FIELD) && at.matches(':disabled');
}
