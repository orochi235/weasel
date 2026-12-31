import type { MenuHost, OpenMenu } from '@weasel-js/routing';
import { attachMenuDismiss, type MenuEntry } from '@weasel-js/menu';
import type { Hud } from '../hud';
import type { Widget } from '../widget';
import { createMenuWidget, type MenuWidget, type MenuWidgetOptions } from './menuWidget';

/** What {@link attachMenuHost} needs beyond the hud and host. `toCanvas` and `canvasSize` default to the hud's
 *  (`Hud.toCanvas`, `Hud.canvasSize`): the canvas `attachHud` bound it to. */
export type AttachMenuHostOptions =
  Pick<MenuWidgetOptions, 'measure' | 'icons' | 'palette' | 'repeat' | 'locale'>
  & Partial<Pick<MenuWidgetOptions, 'toCanvas' | 'canvasSize'>>;

type ReturnTo = { widget: Widget | null; visible: boolean };
const NOWHERE: ReturnTo = { widget: null, visible: false };

/** Draw `host`'s open menu as a widget on `hud`, focused while open. A press
 *  outside it closes the menu, as do focus leaving it, a wheel outside it, the
 *  window losing focus and a resize, all heard on the window of the canvas the
 *  hud is bound to. Closing while the menu holds focus gives focus back to the
 *  widget that held it when the menu took it, unless another widget took focus
 *  meanwhile, and so does the detach this returns. */
export function attachMenuHost(hud: Hud, host: MenuHost, options: AttachMenuHostOptions = {}): () => void {
  const opts = { ...options, toCanvas: options.toCanvas ?? hud.toCanvas, canvasSize: options.canvasSize ?? hud.canvasSize };
  let widget: MenuWidget | null = null;
  let undismiss: (() => void) | null = null;
  // The menu the widget draws, so a redraw of it (same `seq`) hands over its entries and label rather than rebuilding.
  let seq = -1;
  let entries: readonly MenuEntry[] = [];
  let label: string | undefined;
  let returnTo = NOWHERE;
  // A focused menu was taken down and nothing has taken its focus since: the next close gives it back.
  let owed = false;

  // Cleared before removal: removing the focused widget blurs it, and that
  // blur must not read as a press elsewhere.
  const drop = () => {
    const w = widget;
    widget = null;
    undismiss?.();
    undismiss = null;
    if (!w) return;
    hud.remove(w);
    if (!w.disposed) w.dispose();
  };

  const giveBack = () => {
    const { widget: w, visible } = returnTo;
    returnTo = NOWHERE;
    owed = false;
    // A widget that took focus while the menu came down keeps it.
    if (w && hud.focused === null) hud.focus(w, { visible });
  };

  const dismissOn = (w: MenuWidget) => attachMenuDismiss<MouseEvent>(hud.canvasWindow() ?? window, {
    outside: (e) => {
      const p = opts.toCanvas({ x: e.clientX, y: e.clientY });
      return !p || !w.hitTest(p.x, p.y);
    },
    close: () => { if (widget === w) host.close(); },
    // An on-screen keyboard opening for a text row resizes the page; the menu stays to be typed into.
    keepOnResize: () => w.editing?.() === true,
  });

  const install = (open: OpenMenu) => {
    // A canvas a transform flattens shows no menu, so none opens on it.
    if (!opts.toCanvas(open.client)) { host.close(); return; }
    const w = createMenuWidget({
      ...opts, open, canvasWindow: hud.canvasWindow,
      close: () => { if (host.current()?.seq === open.seq) host.close(); },
      onChange: () => hud.requestRedraw(),
    });
    widget = w;
    seq = open.seq;
    ({ entries, label } = open);
    hud.add(w);
    undismiss = dismissOn(w);
    // A menu that cannot take focus could never be dismissed, so it does not open.
    if (hud.focus(w)) owed = false;
    else { drop(); host.close(); }
  };

  // Removing a widget can run user code (a text row commits its draft) that changes the host again; the host is
  // read afresh after each removal rather than acting on what it held before.
  let syncing = false;
  let again = false;
  const step = () => {
    const open = host.current();
    if (open && widget && open.seq === seq) {
      if (open.entries !== entries || open.label !== label) {
        ({ entries, label } = open);
        widget.setEntries(entries, open);
      }
      return;
    }
    if (widget && hud.focused === widget) owed = true;
    drop();
    if (again) return;
    if (!open) {
      if (owed) giveBack();
      else returnTo = NOWHERE;
      return;
    }
    // Read once the last menu is down, since its last edit's setter can have moved focus.
    if (!owed) returnTo = { widget: hud.focused, visible: hud.focusVisible };
    install(open);
  };
  const sync = () => {
    if (syncing) { again = true; return; }
    syncing = true;
    try {
      do { again = false; step(); } while (again);
    } finally { syncing = false; }
  };

  const unsubscribe = host.subscribe(sync);
  const unfocus = hud.subscribeFocus((f) => {
    if (f !== null) owed = false;
    if (widget && f !== widget) host.close();
  });
  sync();
  return () => {
    unsubscribe();
    unfocus();
    if (widget && hud.focused === widget) owed = true;
    drop();
    if (owed) giveBack();
    returnTo = NOWHERE;
  };
}
