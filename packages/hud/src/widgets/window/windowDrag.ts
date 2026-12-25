import type { HudPointerEvent, WidgetBounds } from '../../widget';
import { clampRectWithin } from '@weasel-js/geom';
import { createControlEdits, type Edit, type EditPart } from '@weasel-js/ui-input';
import { applyWindowDrag, type WindowZone } from './zones';

/** The zone a press in `z` drags. With no titlebar to grab, the interior is the move handle — it is
 *  inert otherwise, and a window you cannot move is worse than one you cannot click through. */
export function dragZoneFor(z: WindowZone | null, chrome: boolean, passing: boolean): WindowZone | null {
  if (chrome) return z;
  if (z === 'close') return 'title';
  return !passing && z === 'content' ? 'title' : z;
}

interface Point { x: number; y: number }

const sameBounds = (a: WidgetBounds, b: WidgetBounds) => a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height;

/** What a window's drag reads and moves. */
export interface WindowDragHost {
  bounds(): WidgetBounds;
  /** The zone of the window under `(x, y)`. */
  zoneAt(x: number, y: number): WindowZone | null;
  /** The zone a press in `z` drags. */
  dragZone(z: WindowZone | null): WindowZone | null;
  minW: number;
  minH: number;
  /** `next`, a drag of `zone` from `start` not yet held to the minimum size, held to the window's shape and to that
   *  size. Absent, any box goes, and the drag holds each axis to `minW` and `minH`. */
  fit?(start: WidgetBounds, next: WidgetBounds, zone: WindowZone): WidgetBounds;
  /** `b` pulled back onto the host. */
  clampOnHost(b: WidgetBounds): WidgetBounds;
  /** The host's top edge, or null while its size is unknown. */
  hostTop(): number | null;
  /** Moves whenever the host's size changes, so a drag can tell whether it changed since the press. */
  hostGeneration(): number;
  /** Puts the window at `b`, moved through `zone`: `'title'` is a move, any other a resize. */
  place(b: WidgetBounds, zone: WindowZone): void;
  /** The close box was pressed and released. */
  close(): void;
  /** The interior was pressed and released at `p` without a drag. */
  click(p: { x: number; y: number }): void;
}

/** A window's press, drag and release: moving or resizing it, closing it, or clicking its interior. */
export interface WindowDrag {
  pointer(evt: HudPointerEvent): void;
  /** True while a press is moving the window: dragging its titlebar, or its interior where that moves it. */
  readonly moving: boolean;
  /** Ends any drag in flight, the window put back where it began. */
  cancel(): void;
  /** Ends any drag in flight, the window left where its owner has put it. */
  drop(): void;
}

/** A press on the window: the zone it landed in, the one it drags, and where it was. */
interface WindowPress {
  zone: WindowZone | null;
  drags: WindowZone | null;
  origin: Point;
  edit: Edit<WidgetBounds> | null;
  /** Where the window was last dragged to: null for a press that has not moved, whose release is a click. */
  at: Point | null;
  /** The host's generation at the press. */
  host: number;
}

const finite = (evt: Point): boolean => Number.isFinite(evt.x) && Number.isFinite(evt.y);

export function createWindowDrag(host: WindowDragHost): WindowDrag {
  let press: WindowPress | null = null;
  // False once the owner has moved the window under a drag, whose edit then has nothing left to change.
  let held = false;
  const part: EditPart<WidgetBounds, WidgetBounds> = { read: (b) => (held ? b : undefined), write: (_, b) => b };
  const callbacks = {
    onInput(b: WidgetBounds) { if (!sameBounds(b, host.bounds())) host.place(b, press?.drags ?? 'title'); },
  };
  const edits = createControlEdits<WidgetBounds>({
    value: host.bounds, callbacks: () => callbacks, refuses: () => false, redraw: () => {},
  });

  // On a host whose size changed under the drag, where it began may now be off the host: put it back pulled onto it.
  // On an unchanged host, exactly where it began, which may overhang after an earlier resize.
  const cancel = (): void => {
    const edit = press?.edit;
    if (edit?.open && press!.host !== host.hostGeneration()) edit.cancel(host.clampOnHost(edit.from));
    edits.end();
    press = null;
  };
  const dragTo = ({ drags, origin, edit }: WindowPress, to: Point): void => {
    if (!edit || !drags) return;
    const start = edit.from;
    const dx = to.x - origin.x, dy = to.y - origin.y;
    // A shape that fits the drag takes the extents unclamped, so clamping one axis first cannot skew how it combines
    // them; it applies the minimum itself.
    const dragged = host.fit
      ? host.fit(start, applyWindowDrag(start, drags, dx, dy, -Infinity, -Infinity), drags)
      : applyWindowDrag(start, drags, dx, dy, host.minW, host.minH);
    // Only 'title' translates without resizing (zones.ts), so it is the
    // one drag where pulling the window back cannot fight the gesture. A
    // north pull stops at the host's top instead, so the titlebar it
    // carries stays in reach; the other edges stay free.
    edit.input(drags === 'title' ? host.clampOnHost(dragged) : holdTop(start, dragged, drags));
  };
  /** `dragged`, a north pull from `start`, stopped at the host's top with its bottom held — or at the top `start`
   *  already had, if it began above the host. The minimum size still wins. */
  const holdTop = (start: WidgetBounds, dragged: WidgetBounds, drags: WindowZone): WidgetBounds => {
    const top = host.hostTop();
    if (top === null || (drags !== 'n' && drags !== 'ne' && drags !== 'nw')) return dragged;
    const limit = Math.min(top, start.y);
    if (dragged.y >= limit) return dragged;
    const bottom = start.y + start.height;
    const reach = bottom - limit;
    if (host.fit) return host.fit(start, { x: dragged.x, y: limit, width: reach, height: reach }, drags);
    const height = Math.max(host.minH, reach);
    return { ...dragged, y: bottom - height, height };
  };
  const release = (was: WindowPress, to: Point): void => {
    // Only where the pointer has moved since: the window may have been held on its host from there.
    if (was.at && finite(to) && (to.x !== was.at.x || to.y !== was.at.y)) dragTo(was, to);
    was.edit?.commit();
    press = null;
    if (was.drags === 'close' && host.zoneAt(to.x, to.y) === 'close') host.close();
    else if (was.zone === 'content' && !was.at && host.zoneAt(to.x, to.y) === 'content') host.click({ x: to.x, y: to.y });
  };

  return {
    get moving() { return press?.drags === 'title' && press.at !== null; },
    cancel,
    drop() {
      held = false;
      edits.sync();
      press = null;
    },
    pointer(evt) {
      switch (evt.type) {
        case 'down': {
          if (!finite(evt)) break;
          cancel();
          const zone = host.zoneAt(evt.x, evt.y);
          const drags = host.dragZone(zone);
          held = true;
          const moves = drags !== null && drags !== 'close' && drags !== 'content';
          press = { zone, drags, origin: { x: evt.x, y: evt.y }, edit: moves ? edits.begin(part, { same: sameBounds }) : null, at: null, host: host.hostGeneration() };
          break;
        }
        case 'move': {
          if (!press?.drags || !finite(evt)) break;
          // The dispatcher sends a move only once the press crossed the `gestures.dragPx` kit setting.
          press.at = { x: evt.x, y: evt.y };
          dragTo(press, press.at);
          break;
        }
        case 'up': {
          if (press) release(press, evt);
          break;
        }
        case 'cancel': {
          cancel();
          break;
        }
        // The cursor is resolved per point via `cursorAt`, so hover carries no
        // state and needs no redraw.
        default:
          break;
      }
    },
  };
}

/** The host a window is held on: its size as the last draw saw it. */
export interface HostHold {
  /** `b` pulled back onto the host; `b` itself before any draw has given a size with area. */
  clamp(b: WidgetBounds): WidgetBounds;
  /** The host's top edge, 0; null before any draw has given a size with area. */
  top(): number | null;
  /** Moves each time `resize` records a new size. */
  generation(): number;
  /** Records the host's size from a draw; true when it changed to one with area, so the window should be held again. */
  resize(dims: { width: number; height: number }): boolean;
}

/** No host size until a draw supplies one with area, so a window never drawn at a real size is not clamped; each
 *  draw at a new size with area holds it again. A draw at no area (before layout, collapsed) is ignored. */
export function createHostHold(): HostHold {
  let dims: { width: number; height: number } | null = null;
  let generation = 0;
  return {
    clamp(b) {
      if (!dims) return b;
      const r = clampRectWithin(b, { x: 0, y: 0, width: dims.width, height: dims.height });
      return { ...b, x: r.x, y: r.y };
    },
    top: () => (dims ? 0 : null),
    generation: () => generation,
    resize(next) {
      if (!(next.width > 0 && next.height > 0)) return false;
      const was = dims;
      dims = next;
      const changed = !was || was.width !== next.width || was.height !== next.height;
      if (changed) generation++;
      return changed;
    },
  };
}
