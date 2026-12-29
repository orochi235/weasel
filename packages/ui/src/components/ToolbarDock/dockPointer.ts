import type { RefObject } from 'react';
import { flushSync } from 'react-dom';
import { ownClosest } from '@weasel-js/gestures';
import { swallowNextClick, type ControlDrag, type ControlDragRun, type ControlPress } from '@weasel-js/routing';
import { deepEqual } from '@weasel-js/registry';
import { blockFrame, clientToBlock } from '../../overlays/blockFrame';
import { isDrawn } from './dockVisibility';
import { DOCK_HANDLE } from './dockContext';
import { barElement, DOCK_BAR, DOCK_ROOT, drawnBars, movedLayout, spreadTarget, type DockDropMark, type DockPoint } from './dockDrop';
import { barOrientation, emptyDocks, measureBar, measureEdges, measureScene, tearStep, type DockHold } from './dockTear';
import { canEnter, floatOf, type DockBar, type DockSpec, type FloatPlace, type ToolbarLayout } from './layout';
import type { DockDragView } from './useDockDrag';

/** The dock as last rendered, as a bar's drag reads it. */
export interface BarDragNow {
  docks: readonly DockSpec[];
  bars: readonly DockBar[];
  layout: ToolbarLayout;
  /** Whether a handle drags its bar; turned off, it ends a drag under way. */
  movable: boolean;
  /** Unset, no drag starts, and one under way ends. */
  onLayoutChange?: (layout: ToolbarLayout) => void;
}

/** What {@link barDrag} works with. */
export interface BarDragHost {
  root: RefObject<HTMLElement | null>;
  /** The layer floating bars sit in. */
  layer: RefObject<HTMLElement | null>;
  now: () => BarDragNow;
  setView: (update: (v: DockDragView | null) => DockDragView | null) => void;
  /** Called with the layout the release settles on. */
  commit: (next: ToolbarLayout) => void;
}

const same = (a: DockDropMark | FloatPlace | null, b: DockDropMark | FloatPlace | null) => deepEqual(a, b);

/** The bar `id` as `now` offers it, where a drag of it may begin or go on: movable, with a callback to tell. */
function draggable(now: BarDragNow, id: string | null): DockBar | undefined {
  return id !== null && now.movable && now.onLayoutChange ? now.bars.find((b) => b.id === id) : undefined;
}

/** The id of the bar whose handle `pressed` is in, for a handle of the dock at `root` and not one nested in it. */
function pressedBar(root: HTMLElement, pressed: Element): string | null {
  const handle = ownClosest(root, pressed, `[${DOCK_HANDLE}]`, `[${DOCK_ROOT}]`);
  return handle && (ownClosest(root, handle, `[${DOCK_BAR}]`, `[${DOCK_ROOT}]`)?.getAttribute(DOCK_BAR) ?? null);
}

/**
 * The drag of a dock's bars by their handles, one at a time. Each move marks where the bar would land; the release
 * moves it there in the layout the dock has at that moment, by where the pointer is let go.
 */
export function barDrag(host: BarDragHost): ControlDrag {
  let held = false;
  return {
    id: 'dock.bar.move',
    label: 'Move toolbar',
    opens: 'travel',
    begin(press) {
      const root = host.root.current;
      const layer = host.layer.current;
      const bar = root && layer && !held ? draggable(host.now(), pressedBar(root, press.element)) : undefined;
      if (!root || !layer || !bar) return null;
      held = true;
      return barRun(host, { root, layer, barId: bar.id, press }, () => { held = false; });
    },
  };
}

/** What a drag shows that follows from the bar and the docks as they are now, rather than from the pointer. */
function drawnParts(root: HTMLElement, layer: HTMLElement, { docks, layout }: BarDragNow, bar: DockBar) {
  return {
    unavailable: docks.filter((d) => !canEnter(bar, d)).map((d) => d.id),
    empties: emptyDocks(docks, bar, layout, drawnBars(root)),
    edges: measureEdges(root, layer),
  };
}

/**
 * One bar's drag from `press`, calling `over` as it ends. Only the press's own facts are kept from move to move: the
 * point pressed, in the floating layer's px, and where the bar was when it lifted. The bar, the docks and their
 * boxes are read afresh at every step and at the release, so a drop always answers to the dock as drawn then.
 */
function barRun(
  { now, setView, commit }: BarDragHost,
  { root, layer, barId, press }: { root: HTMLElement; layer: HTMLElement; barId: string; press: ControlPress },
  over: () => void,
): ControlDragRun {
  const pressed = clientToBlock(press.at, blockFrame(layer));
  const torn = { now: false };
  let hold: DockHold | null = null;
  let orientation: FloatPlace['orientation'] | undefined;
  let shown = '';
  let measured: BarDragNow | null = null;
  let queued = false;
  let ended = false;
  // Where the last move put the pointer: a release the page missed ends here, since where it was let go is unknown.
  let last: DockPoint | null = null;

  // Commits what the view draws from the bar and docks before anything is hit tested, so the strips of empty docks
  // are there to drop on from the first step, and a dock emptied or filled since gains or loses its strip.
  const draw = (n: BarDragNow, bar: DockBar, h: DockHold, facing: FloatPlace['orientation'], lifting: boolean): void => {
    const parts = drawnParts(root, layer, n, bar);
    const key = JSON.stringify(parts);
    if (key === shown) return;
    shown = key;
    const fresh = { ...parts, unavailable: new Set(parts.unavailable) };
    // A bar that floats already is drawn under the pointer from the lift; a docked one once it tears off.
    const float = floatOf(n.layout, barId) ? { ...h.from, orientation: facing } : null;
    flushSync(() => setView((v) => (v === null || lifting ? { barId, drop: null, float, size: h.size, ...fresh } : { ...v, ...fresh })));
  };

  const liveBar = (n: BarDragNow) => {
    const slot = barElement(root, barId);
    return slot && isDrawn(slot) ? draggable(n, barId) : undefined;
  };

  const stepAt = (p: DockPoint) => {
    const n = now();
    const bar = liveBar(n);
    measured = n;
    if (!bar) return null;
    const lifting = hold === null;
    const facing = barOrientation(n.layout, n.docks, barId);
    if (!hold || facing !== orientation) {
      const measuredBar = measureBar(root, layer, barId);
      hold = { ...measuredBar, from: hold?.from ?? measuredBar.from };
      orientation = facing;
    }
    draw(n, bar, hold, facing, lifting);
    const frame = blockFrame(layer);
    const scene = measureScene(root, layer, n.docks, barId, frame);
    const at = clientToBlock(p, frame);
    const step = tearStep({ scene, hold, orientation: facing, floating: floatOf(n.layout, barId) !== undefined, bar, docks: n.docks, p: at, travel: { x: at.x - pressed.x, y: at.y - pressed.y } }, torn);
    const was = n.layout;
    const next = step.drop ? movedLayout(was, barId, spreadTarget(was, barId, step.drop.target, drawnBars(root))) : step.float && movedLayout(was, barId, { float: step.float });
    return { next, mark: next && step.drop ? step.drop.mark : null, float: step.float, size: hold.size };
  };
  const preview = (p: DockPoint) => {
    const step = stepAt(p);
    setView((v) => (!step ? null : v === null || (same(v.drop, step.mark) && same(v.float, step.float) && v.size === step.size) ? v : { ...v, drop: step.mark, float: step.float, size: step.size }));
  };

  return {
    move(to) {
      last = to;
      preview(last);
    },
    end(_, release, why) {
      ended = true;
      over();
      const at = why === 'missed' ? last : release?.at;
      // Worked out before the view is let go, so the strips a release over them lifts the bar to draw are hit.
      const step = release && at ? stepAt(at) : null;
      setView(() => null);
      if (!step) return;
      swallowNextClick(root, { pointerId: press.event.pointerId });
      if (step.next) commit(step.next);
    },
    live() {
      const current = now();
      if (ended || !liveBar(current)) return false;
      if (last && measured && !queued &&
        (current.docks !== measured.docks || current.bars !== measured.bars || current.layout !== measured.layout)) {
        queued = true;
        // Strip geometry must be committed before hit testing, outside the layout effect that calls live.
        queueMicrotask(() => {
          queued = false;
          if (!ended && last) preview(last);
        });
      }
      return true;
    },
  };
}
