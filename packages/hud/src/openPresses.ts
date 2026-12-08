import type { Hud } from './hud';
import type { HudPointerEvent, Widget } from './widget';

/**
 * The presses `hud.press` opened on widgets that no click or drag has closed yet. A HUD widget event
 * carries no pointer, so a widget holds one press at a time: each is recorded with the gesture that
 * opened it (`by`, the affordance the dispatcher hands every event of one gesture), and another
 * gesture neither opens, drives, nor closes it.
 */
export interface OpenPresses {
  /**
   * Records the press gesture `by` opened on `widget`, on `hud` when known: one taken off it before the
   * sweep hears no `cancel`. Returns false, recording nothing, while `widget` holds another gesture's press.
   */
  opened(widget: Widget, hud: Hud | undefined, by: object): boolean;
  /** Whether gesture `by` may send `widget` its moves and its end: `opened` did not refuse it, and no other gesture's press is open there. */
  drives(widget: Widget, by: object): boolean;
  /** A click or a drag's end by gesture `by` is closing `widget`'s press. False, closing nothing, where `by` does not drive it. */
  closed(widget: Widget, by: object): boolean;
  /**
   * Close what each release or pointer cancel in `win` leaves open of the presses its pointer made, and
   * on a window blur every press made in `win`. A watched `pointerdown` from a pointer that still holds
   * a press closes that press at once: its release was lost. Returns the unwatch, which drops a pending
   * sweep and cancels at once the presses on `hud` (given) and, once `win`'s last watcher leaves, those made in `win`.
   */
  watch(win: Window, hud?: Hud): () => void;
}

/** Whether `w` is still on `hud` and not disposed: a widget taken off it hears nothing more from the pointer. */
export function onHud(hud: Hud, w: Widget): boolean {
  return w.disposed !== true && hud.widgets().includes(w);
}

const CANCEL: HudPointerEvent = { type: 'cancel', native: null };

/** The window and pointer a press came from; either is unknown for a press no watched `pointerdown` preceded. */
interface Press { hud: Hud | undefined; win: Window | undefined; pointerId: number | undefined; by: object }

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
  // The gestures `opened` turned away, so their click or drag reaches nothing.
  const refused = new WeakSet<object>();
  // The watched `pointerdown` the dispatcher is handling: window capture hears it before the canvas does.
  // Held only until the press it belongs to is recorded or its pointer ends, so a later press no pointerdown
  // preceded does not inherit it.
  let down: { win: Window; pointerId: number } | null = null;
  // How many watchers each window has: one unwatching leaves `down` to the others.
  const watchers = new Map<Window, number>();

  const drives = (widget: Widget, by: object): boolean => {
    if (refused.has(by)) return false;
    const press = open.get(widget);
    return press === undefined || press.by === by;
  };
  /** Ends `press` on `widget` with a `cancel` if it is still the open one; a throwing widget stops no other. */
  const cancel = (widget: Widget, press: Press): void => {
    if (open.get(widget) !== press) return;
    open.delete(widget);
    if (!(press.hud ? onHud(press.hud, widget) : widget.disposed !== true)) return;
    try {
      widget.onPointer(CANCEL);
    } catch (err) {
      console.error('weasel: a HUD widget threw on cancel', err);
    }
  };
  const cancelNow = (ends: (press: Press) => boolean): void => {
    for (const [widget, press] of [...open]) if (ends(press)) cancel(widget, press);
  };
  return {
    opened(widget, hud, by) {
      const from = down;
      down = null;
      if (open.has(widget)) {
        refused.add(by);
        return false;
      }
      open.set(widget, { hud, win: from?.win, pointerId: from?.pointerId, by });
      return true;
    },
    drives,
    closed(widget, by) {
      if (!drives(widget, by)) return false;
      open.delete(widget);
      return true;
    },
    watch(win, hud) {
      const pending = new Set<number>();
      const onDown = (e: Event): void => {
        const { pointerId } = e as PointerEvent;
        cancelNow((press) => press.win === win && press.pointerId === pointerId);
        down = { win, pointerId };
      };
      const sweep = (pointerId: number | undefined): void => {
        const seen = [...open].filter(([, press]) => endedBy(press, win, pointerId));
        const id = win.setTimeout(() => {
          pending.delete(id);
          for (const [widget, press] of seen) cancel(widget, press);
        }, 0);
        pending.add(id);
      };
      const onEnd = (e: Event): void => {
        const { pointerId } = e as PointerEvent;
        if (down?.win === win && down.pointerId === pointerId) down = null;
        sweep(pointerId);
      };
      const onBlur = (): void => {
        if (down?.win === win) down = null;
        sweep(undefined);
      };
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
        if (hud) cancelNow((press) => press.hud === hud);
        const left = (watchers.get(win) ?? 1) - 1;
        if (left > 0) { watchers.set(win, left); return; }
        watchers.delete(win);
        if (down?.win === win) down = null;
        cancelNow((press) => press.win === win || (press.win === undefined && watchers.size === 0));
      };
    },
  };
}
