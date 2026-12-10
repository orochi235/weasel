import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
import { startThresholdDrag, swallowNextClick, type ThresholdDragHandle } from '@weasel-js/routing';
import { deepEqual } from '@weasel-js/registry';
import { movedLayout, spreadTarget, type DockDropMark, type DockPoint } from './dockDrop';
import { grabBar, measureEmpties, scrolledBy, tearStep, type DockGrab } from './dockTear';
import { canEnter, type DockBar, type DockSpec, type FloatPlace, type ToolbarLayout } from './layout';
import type { DockDragView } from './useDockDrag';

/** What a bar's drag reads as it goes: the dock's current docks and layout, and the drag threshold. */
export interface BarDragNow {
  docks: readonly DockSpec[];
  layout: ToolbarLayout;
  dragPx: number | undefined;
}

/** What {@link startBarDrag} works with. */
export interface BarDragSession {
  root: HTMLElement;
  layer: HTMLElement;
  bar: DockBar;
  now: RefObject<BarDragNow>;
  setView: (update: (v: DockDragView | null) => DockDragView | null) => void;
  /** Called with the layout the release settles on. */
  commit: (next: ToolbarLayout) => void;
  /** Called once the drag is over, however it ended. */
  done: () => void;
}

const same = (a: DockDropMark | FloatPlace | null, b: DockDropMark | FloatPlace | null) => deepEqual(a, b);

/**
 * Starts dragging `session.bar` from the press `e`. Each move marks where the bar would land; the release moves it
 * there in the layout the dock has at that moment, by where the pointer is let go.
 */
export function startBarDrag(session: BarDragSession, e: ReactPointerEvent<HTMLElement>): ThresholdDragHandle {
  const { root, layer, bar, now } = session;
  const press = { clientX: e.clientX, clientY: e.clientY };
  const torn = { now: false };
  let grab: DockGrab | null = null;

  // The boxes are measured once, at the press, so a pointer is moved back by however far the docks have scrolled since.
  const stepAt = (g: DockGrab, p: DockPoint) => {
    if (g.empties === null) {
      const drawn = measureEmpties(root, g);
      if (drawn.length) g.empties = drawn;
    }
    const by = scrolledBy(root, g);
    const step = tearStep(g, bar, press, { clientX: p.clientX - by.x, clientY: p.clientY - by.y }, torn, now.current.docks);
    const was = now.current.layout;
    const next = step.drop ? movedLayout(was, bar.id, spreadTarget(was, bar.id, step.drop.target, g.drawn)) : step.float && movedLayout(was, bar.id, { float: step.float });
    return { next, mark: next && step.drop ? step.drop.mark : null, float: step.float };
  };
  const end = (): void => {
    session.done();
    session.setView(() => null);
  };

  return startThresholdDrag(e, {
    origin: root,
    captureAt: 'threshold',
    threshold: now.current.dragPx,
    onStart: () => {
      const g = grabBar(root, layer, now.current.docks, bar, now.current.layout);
      grab = g;
      const unavailable = new Set(g.boxes.filter((d) => !canEnter(bar, d)).map((d) => d.id));
      session.setView(() => ({ barId: bar.id, unavailable, empties: g.emptyDocks, edges: g.edges, drop: null, float: g.row ? null : g.from, size: g.size }));
    },
    onMove: (ev) => {
      if (!grab) return;
      const { mark, float } = stepAt(grab, ev);
      session.setView((v) => (v === null || (same(v.drop, mark) && same(v.float, float)) ? v : { ...v, drop: mark, float }));
    },
    onEnd: (ev) => {
      end();
      swallowNextClick(root);
      const next = grab && stepAt(grab, ev).next;
      if (next) session.commit(next);
    },
    onClick: end,
    onCancel: end,
  });
}
