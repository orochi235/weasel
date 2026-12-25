import type { RefObject } from 'react';
import { ownClosest } from '@weasel-js/gestures';
import { swallowNextClick, type ControlDrag, type ControlDragRun, type ControlPress } from '@weasel-js/routing';
import { deepEqual } from '@weasel-js/registry';
import { DOCK_HANDLE } from './dockContext';
import { DOCK_BAR, DOCK_ROOT, movedLayout, spreadTarget, type DockDropMark, type DockPoint } from './dockDrop';
import { grabBar, measureEmpties, scrolledBy, tearStep, type DockGrab } from './dockTear';
import { canEnter, type DockBar, type DockSpec, type FloatPlace, type ToolbarLayout } from './layout';
import type { DockDragView } from './useDockDrag';

/** The dock as last rendered, as a bar's drag reads it. */
export interface BarDragNow {
  docks: readonly DockSpec[];
  bars: readonly DockBar[];
  layout: ToolbarLayout;
  /** Whether a handle drags its bar; turned off, it ends a drag under way. */
  movable: boolean;
  /** Unset, no drag starts. */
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
      const { bars, movable, onLayoutChange } = host.now();
      const id = root && layer && movable && onLayoutChange && !held ? pressedBar(root, press.element) : null;
      const bar = id === null ? undefined : bars.find((b) => b.id === id);
      if (!root || !layer || !bar) return null;
      held = true;
      return barRun(host, { root, layer, bar, press }, () => { held = false; });
    },
  };
}

/** One bar's drag from `press`, calling `over` as it ends. */
function barRun(
  { now, setView, commit }: BarDragHost,
  { root, layer, bar, press }: { root: HTMLElement; layer: HTMLElement; bar: DockBar; press: ControlPress },
  over: () => void,
): ControlDragRun {
  const from = { clientX: press.at.x, clientY: press.at.y };
  const torn = { now: false };
  let grab: DockGrab | null = null;
  // Where the last move put the pointer: a release the page missed ends here, since where it was let go is unknown.
  let last: DockPoint | null = null;

  const lift = (): DockGrab => {
    const { docks, layout } = now();
    const g = grabBar(root, layer, docks, bar, layout);
    const unavailable = new Set(g.boxes.filter((d) => !canEnter(bar, d)).map((d) => d.id));
    setView(() => ({ barId: bar.id, unavailable, empties: g.emptyDocks, edges: g.edges, drop: null, float: g.row ? null : g.from, size: g.size }));
    return g;
  };
  // The boxes are measured once, as the bar lifts, so a pointer is moved back by however far the docks have scrolled since.
  const stepAt = (g: DockGrab, p: DockPoint) => {
    if (g.empties === null) {
      const drawn = measureEmpties(root, g);
      if (drawn.length) g.empties = drawn;
    }
    const by = scrolledBy(root, g);
    const { docks, layout: was } = now();
    const step = tearStep(g, bar, from, { clientX: p.clientX - by.x, clientY: p.clientY - by.y }, torn, docks);
    const next = step.drop ? movedLayout(was, bar.id, spreadTarget(was, bar.id, step.drop.target, g.drawn)) : step.float && movedLayout(was, bar.id, { float: step.float });
    return { next, mark: next && step.drop ? step.drop.mark : null, float: step.float };
  };
  return {
    move(to) {
      grab ??= lift();
      last = { clientX: to.x, clientY: to.y };
      const { mark, float } = stepAt(grab, last);
      setView((v) => (v === null || (same(v.drop, mark) && same(v.float, float)) ? v : { ...v, drop: mark, float }));
    },
    end(_, release, why) {
      over();
      const at = why === 'missed' ? last : release && { clientX: release.at.x, clientY: release.at.y };
      const g = release && at && (grab ?? lift());
      setView(() => null);
      if (!release || !at || !g) return;
      swallowNextClick(root);
      const { next } = stepAt(g, at);
      if (next) commit(next);
    },
    live: () => now().movable && now().bars.some((b) => b.id === bar.id),
  };
}
