import type { MenuHost } from '@weasel-js/core';
import { attachMenuDismiss, type MenuEntry } from '@weasel-js/menu';
import type { Hud } from '../hud';
import type { Widget } from '../widget';
import { createMenuWidget, type MenuWidget, type MenuWidgetOptions } from './menuWidget';

/** What {@link attachMenuHost} needs beyond the hud and host. `toCanvas` and `canvasSize` default to the hud's
 *  (`Hud.toCanvas`, `Hud.canvasSize`): the canvas `attachHud` bound it to. */
export type AttachMenuHostOptions =
  Pick<MenuWidgetOptions, 'measure' | 'icons' | 'palette' | 'repeat' | 'locale'>
  & Partial<Pick<MenuWidgetOptions, 'toCanvas' | 'canvasSize'>>;

/** Draw `host`'s open menu as a widget on `hud`, focused while open. A press
 *  anywhere else takes focus from it, which closes the menu, as do a wheel
 *  outside it, the window losing focus and a resize. Closing any other way
 *  gives focus back to the widget that held it when the menu opened, and so does the detach this returns. */
export function attachMenuHost(hud: Hud, host: MenuHost, options: AttachMenuHostOptions = {}): () => void {
  const opts = { ...options, toCanvas: options.toCanvas ?? hud.toCanvas, canvasSize: options.canvasSize ?? hud.canvasSize };
  let widget: MenuWidget | null = null;
  // The menu the widget draws, so a redraw of it (same `seq`) hands over entries rather than rebuilding.
  let seq = -1;
  let entries: readonly MenuEntry[] = [];
  let returnTo: { widget: Widget | null; visible: boolean } = { widget: null, visible: false };

  // Cleared before removal: removing the focused widget blurs it, and that
  // blur must not read as a press elsewhere.
  const drop = () => {
    const w = widget;
    widget = null;
    if (!w) return;
    hud.remove(w);
    if (!w.disposed) w.dispose();
  };

  const giveBack = () => {
    const { widget: w, visible } = returnTo;
    returnTo = { widget: null, visible: false };
    if (w) hud.focus(w, { visible });
  };

  const sync = () => {
    const open = host.current();
    if (open && widget && open.seq === seq) {
      if (open.entries !== entries) { entries = open.entries; widget.setEntries(open.entries); }
      return;
    }
    if (!widget) returnTo = { widget: hud.focused, visible: hud.focusVisible };
    const held = widget !== null && hud.focused === widget;
    drop();
    if (!open) {
      if (held) giveBack();
      return;
    }
    const w = createMenuWidget({
      ...opts, open,
      close: () => { if (host.current()?.seq === open.seq) host.close(); },
      onChange: () => hud.requestRedraw(),
    });
    widget = w;
    seq = open.seq;
    entries = open.entries;
    hud.add(w);
    // A menu that cannot take focus could never be dismissed, so it does not open.
    if (!hud.focus(w)) { drop(); host.close(); }
  };

  const unsubscribe = host.subscribe(sync);
  const unfocus = hud.subscribeFocus((f) => { if (widget && f !== widget) host.close(); });
  // The focus subscription above is this host's press-outside.
  const undismiss = attachMenuDismiss<MouseEvent>(window, {
    press: false,
    outside: (e) => {
      if (!widget) return false;
      const p = opts.toCanvas({ x: e.clientX, y: e.clientY });
      return !widget.hitTest(p.x, p.y);
    },
    close: () => { if (widget) host.close(); },
  });
  sync();
  return () => {
    unsubscribe();
    unfocus();
    undismiss();
    const held = widget !== null && hud.focused === widget;
    drop();
    if (held) giveBack();
  };
}
