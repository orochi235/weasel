import type { HudPointerEvent, Widget } from './widget';

/** The widget the pointer is over, told as the pointer enters it, moves within it and leaves it. */
export interface Hover {
  /** The pointer moved to `(sx, sy)`, over `hit`. */
  move(hit: Widget | null, sx: number, sy: number, native: PointerEvent): void;
  /** The pointer left the canvas. */
  leave(): void;
  /** Lets the hovered widget go without a redraw, as the HUD detaches. */
  clear(): void;
}

/**
 * `redraw` hears every change of the hovered widget but the one `clear` makes. `live` answers whether a widget
 * is still on the HUD: one taken off it, or disposed, while hovered is let go of without a `hoverleave`.
 *
 * The change is complete before a widget hears of it, since a widget's `hoverleave` can detach the HUD, move the hover
 * again, or take away the widget the pointer went to.
 */
export function createHover(redraw: () => void, live: (w: Widget) => boolean): Hover {
  let revision = 0;
  let hovered: Widget | null = null;
  // Whether `hovered` has heard a `hovermove`, and so is owed a `hoverleave`.
  let entered = false;
  /** Makes `next` the hovered widget, then tells the last one it was left. False when it already was. */
  const turnTo = (next: Widget | null, native: PointerEvent | null): boolean => {
    if (next === hovered) return false;
    const left = entered ? hovered : null;
    hovered = next;
    entered = false;
    if (left && live(left)) left.onPointer({ type: 'hoverleave', native } satisfies HudPointerEvent);
    return true;
  };

  return {
    move(hit, sx, sy, native) {
      const move = ++revision;
      if (turnTo(hit, native)) redraw();
      if (move !== revision || !hit) return;
      if (hit.hidden || !live(hit)) { hovered = null; return; }
      entered = true;
      // Every move inside the widget, not only the one that entered it: the
      // event carries `x`/`y`, and a widget tracking hover position reads a
      // frozen point otherwise.
      hit.onPointer({ type: 'hovermove', x: sx, y: sy, native } satisfies HudPointerEvent);
    },
    leave() { revision++; if (turnTo(null, null)) redraw(); },
    clear() { revision++; turnTo(null, null); },
  };
}
