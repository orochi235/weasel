import type { Hud } from './hud';
import type { HudPointerEvent, Widget } from './widget';

/** The presses `hud.press` opened on widgets that no click or drag has closed yet. */
export interface OpenPresses {
  /** `hud` is the HUD `widget` is on: one taken off it before the sweep hears no `cancel`. */
  opened(widget: Widget, hud?: Hud): void;
  /** A click or a drag's end is closing `widget`'s press with its own `up` or `cancel`. */
  closed(widget: Widget): void;
  /**
   * Close what each release or pointer cancel in `win` leaves open of the presses its pointer made, and
   * on a window blur every press made in `win`. Returns the unwatch, which also drops a pending sweep.
   */
  watch(win: Window): () => void;
}

/** Whether `w` is still on `hud` and not disposed: a widget taken off it hears nothing more from the pointer. */
export function onHud(hud: Hud, w: Widget): boolean {
  return w.disposed !== true && hud.widgets().includes(w);
}

const CANCEL: HudPointerEvent = { type: 'cancel', native: null };

/** The window and pointer a press came from; either is unknown for a press no watched `pointerdown` preceded. */
interface Press { hud: Hud | undefined; win: Window | undefined; pointerId: number | undefined }

/** Whether `press` is one an event in `win` from `pointerId` (undefined: every pointer) ends. */
function endedBy(press: Press, win: Window, pointerId: number | undefined): boolean {
  if (press.win !== undefined && press.win !== win) return false;
  return pointerId === undefined || press.pointerId === undefined || press.pointerId === pointerId;
}

/**
 * A long-press, a second finger joining a pinch, or a pointer the browser takes back spends a press
 * without the click or drag that would send its `up`. Without this a button stays lit and a held stepper
 * chip keeps repeating. A release closes what it left open a task later, once the dispatcher has sent
 * its click or ended its drag, and only the presses its own pointer made that were open when it happened.
 */
export function createOpenPresses(): OpenPresses {
  // Each press is an object of its own, so a sweep can tell a later press on the same widget from the one it saw.
  const open = new Map<Widget, Press>();
  // The watched `pointerdown` the dispatcher is handling: window capture hears it before the canvas does.
  // Held only until the press it belongs to is recorded or its pointer ends, so a later press no pointerdown
  // preceded does not inherit it.
  let down: { win: Window; pointerId: number } | null = null;
  // How many watchers each window has: one unwatching leaves `down` to the others.
  const watchers = new Map<Window, number>();
  return {
    opened(widget, hud) {
      open.set(widget, { hud, win: down?.win, pointerId: down?.pointerId });
      down = null;
    },
    closed(widget) { open.delete(widget); },
    watch(win) {
      const pending = new Set<number>();
      const onDown = (e: Event): void => { down = { win, pointerId: (e as PointerEvent).pointerId }; };
      const sweep = (pointerId: number | undefined): void => {
        const seen = [...open].filter(([, press]) => endedBy(press, win, pointerId));
        const id = win.setTimeout(() => {
          pending.delete(id);
          for (const [widget, press] of seen) {
            if (open.get(widget) !== press) continue;
            open.delete(widget);
            if (press.hud ? onHud(press.hud, widget) : widget.disposed !== true) widget.onPointer(CANCEL);
          }
        }, 0);
        pending.add(id);
      };
      const onEnd = (e: Event): void => {
        const { pointerId } = e as PointerEvent;
        if (down?.win === win && down.pointerId === pointerId) down = null;
        sweep(pointerId);
      };
      const onBlur = (): void => { sweep(undefined); };
      watchers.set(win, (watchers.get(win) ?? 0) + 1);
      win.addEventListener('pointerdown', onDown, true);
      win.addEventListener('pointerup', onEnd, true);
      win.addEventListener('pointercancel', onEnd, true);
      win.addEventListener('blur', onBlur);
      return () => {
        win.removeEventListener('pointerdown', onDown, true);
        win.removeEventListener('pointerup', onEnd, true);
        win.removeEventListener('pointercancel', onEnd, true);
        win.removeEventListener('blur', onBlur);
        for (const id of pending) win.clearTimeout(id);
        pending.clear();
        const left = (watchers.get(win) ?? 1) - 1;
        if (left > 0) { watchers.set(win, left); return; }
        watchers.delete(win);
        if (down?.win === win) down = null;
      };
    },
  };
}
