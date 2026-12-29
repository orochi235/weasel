import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';
import { useControlDrags } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { activeNear } from '../../focusNear';
import { DOCK_HANDLE } from './dockContext';
import { barElement, DOCK_ROOT, drawnBars, drawnLayout, isRtlAt, keyTarget, movedLayout, placeWords, spreadTarget, type DockDropMark } from './dockDrop';
import { barDrag } from './dockPointer';
import { floatWhereDrawn, homeTarget } from './dockTear';
import { floatOf, homeDock, resolveLayout, type DockBar, type DockEdge, type DockSpec, type FloatPlace, type ToolbarLayout } from './layout';
import { isNudgeChord } from '@weasel-js/ui-input';

/**
 * What a drag in progress shows: the bar it lifted, the drawn docks that bar may not enter, where it would drop, and
 * where it floats under the pointer once it has left its dock, or all along for a bar that floated already.
 */
export interface DockDragView {
  barId: string;
  unavailable: ReadonlySet<string>;
  /** The docks the bar may enter that draw no bar, each drawn as a strip it can drop on. */
  empties: readonly string[];
  /** How far in from its side each edge's drawn docks reach, past which that edge's strips are laid one after another. */
  edges: Readonly<Partial<Record<DockEdge, number>>>;
  drop: DockDropMark | null;
  float: FloatPlace | null;
  /** The bar's size at the press: the room its dock slot keeps while it floats. */
  size: { w: number; h: number };
}

/** What {@link useDockDrag} reads. */
export interface DockDragArgs {
  /** The dock's own element, under which its docks, rows and bars are marked. */
  root: RefObject<HTMLElement | null>;
  /** The layer floating bars sit in. */
  layer: RefObject<HTMLElement | null>;
  docks: readonly DockSpec[];
  bars: readonly DockBar[];
  /** The layout as drawn, already resolved. */
  layout: ToolbarLayout;
  /** The layout the host passed, before resolving: a move stays drawn until this is a new object. */
  source: ToolbarLayout | undefined;
  /** Unset, the handles move nothing. */
  onLayoutChange?: (layout: ToolbarLayout) => void;
  /** Whether the handles move bars; turned off, it ends a drag under way, as Escape would. */
  movable: boolean;
}

/** The handlers one bar's handle takes. Its drag needs none: the dock's root hears the press. */
export interface DockHandleHandlers {
  onKeyDown: (e: ReactKeyboardEvent<HTMLElement>) => void;
}

/** What {@link useDockDrag} gives the dock. */
export interface DockDrag {
  view: DockDragView | null;
  /** The layout to draw: the last move made, until `source` changes, else `layout`. The next move starts from it. */
  layout: ToolbarLayout;
  /** Where the last keyboard move landed; empty until one has. */
  announcement: { sequence: number; words: string } | null;
  /** One bar's handlers: the same function across renders, giving the same object for a bar each time. */
  handlers: (barId: string) => DockHandleHandlers;
}

export function dockHandleKeys(layout: ToolbarLayout, docks: readonly DockSpec[], bar: DockBar) {
  return { arrows: !floatOf(layout, bar.id), toggle: bar.float === true && homeDock(docks, bar) !== undefined };
}

const ARROWS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);

/**
 * Moving bars by their handles. Dragged past the threshold, a handle lifts its bar: docks it may not enter are listed
 * in `view.unavailable`, and `view.drop` says where it would land. A bar that may float tears off its dock past
 * `TEAR_PX` and floats under the pointer in `view.float`; over a dock it may enter it drops into that dock again. The
 * release calls `onLayoutChange` once, and the click it raises is swallowed; Escape cancels, and a drop where the bar
 * already is calls nothing. The move is drawn until `source` is a new object, which is how a host accepts it; a host
 * that ignores a move keeps seeing it, and moving from it, until its next layout. Alt+arrows on a focused handle move the bar by a slot, a row, or a dock, and Alt+Enter
 * floats it where it is or docks it again; either keeps focus on the handle and sets `announcement`. A bar drawn as
 * nothing is stepped over and keeps its place.
 */
export function useDockDrag({ root, layer, docks, bars, layout: given, source, onLayoutChange, movable }: DockDragArgs): DockDrag {
  const [held, setHeld] = useState<{ next: ToolbarLayout; over: ToolbarLayout | undefined } | null>(null);
  // The host's first layout after the move supersedes it for good, so a later one equal to the old (a reset to
  // undefined) does not bring the move back.
  if (held !== null && held.over !== source) setHeld(null);
  const holding = held !== null && held.over === source;
  // Reconciled afresh, so the held move takes in docks and bars the host has changed since.
  const kept = useMemo(() => (holding ? resolveLayout(docks, bars, held.next) : null), [holding, held, docks, bars]);
  const layout = kept ?? given;
  const latest = useLatest({ docks, bars, layout, source, onLayoutChange, movable });
  const refocus = useRef<{ id: string; handle: HTMLElement } | null>(null);
  const [view, setView] = useState<DockDragView | null>(null);
  const [announcement, setAnnouncement] = useState<DockDrag['announcement']>(null);
  const pending = useRef<{ id: string; sequence: number; over: ToolbarLayout | undefined; toggled: boolean } | null>(null);
  const sequence = useRef(0);
  useLayoutEffect(() => {
    const move = pending.current;
    const dock = root.current;
    if (!move || !dock) return;
    if (move.over !== source) pending.current = null;
    const bar = bars.find((b) => b.id === move.id);
    const drawn = drawnBars(dock);
    const words = bar && drawn.has(bar.id)
      ? floatOf(layout, bar.id)
        ? `${bar.label} toolbar floating`
        : placeWords(drawnLayout(layout, drawn, bar.id), docks, bar, move.toggled ? 'docked' : undefined)
      : '';
    setAnnouncement((previous) => previous?.sequence === move.sequence && previous.words === words ? previous : { sequence: move.sequence, words });
  }, [root, bars, docks, layout, source, held]);

  // A moved bar may be drawn afresh in its new row, or in the floating layer, so its handle is found again by the bar's mark.
  useLayoutEffect(() => {
    const moved = refocus.current;
    refocus.current = null;
    const dock = root.current;
    if (!moved || !dock) return;
    const slot = barElement(dock, moved.id);
    const handle = slot?.contains(moved.handle) ? moved.handle : Array.from(
      slot?.querySelectorAll<HTMLElement>(`[${DOCK_HANDLE}]`) ?? [],
    ).find((el) => el.closest(`[${DOCK_ROOT}]`) === dock);
    if (handle && handle !== activeNear(handle)) handle.focus();
  });

  const barOf = (id: string) => latest.current.bars.find((b) => b.id === id);

  // Drawn as moved until the host's layout arrives, which it may send a tick later.
  const commit = (next: ToolbarLayout): void => {
    pending.current = null;
    offer(next);
  };

  const offer = (next: ToolbarLayout): void => {
    setHeld({ next, over: latest.current.source });
    latest.current.onLayoutChange?.(next);
  };

  const [drags] = useState(() => [barDrag({ root, layer, now: () => latest.current, setView, commit })]);
  useControlDrags(root, drags);

  /** Alt+Enter: a docked bar floats where it is drawn, and a floating one docks at the end of its home dock. */
  const toggleFloat = (was: ToolbarLayout, bar: DockBar): ToolbarLayout | null => {
    const specs = latest.current.docks;
    if (floatOf(was, bar.id)) {
      const to = homeTarget(was, specs, bar);
      return to && movedLayout(was, bar.id, to);
    }
    const place = root.current && layer.current && floatWhereDrawn(root.current, layer.current, was, specs, bar.id);
    return place && movedLayout(was, bar.id, { float: place });
  };

  const onKeyDown = (barId: string, e: ReactKeyboardEvent<HTMLElement>): void => {
    const { layout: was, docks: specs, onLayoutChange: done, movable } = latest.current;
    const bar = barOf(barId);
    if (!bar || !movable || !done || !isNudgeChord(e)) return;
    const { arrows, toggle } = dockHandleKeys(was, specs, bar);
    const floats = toggle && e.key === 'Enter';
    if (!floats && !(arrows && ARROWS.has(e.key))) return;
    e.preventDefault();
    e.stopPropagation();
    const drawn = root.current ? drawnBars(root.current) : new Set(latest.current.bars.map((b) => b.id));
    let moved: ToolbarLayout | null;
    if (floats) moved = toggleFloat(was, bar);
    else {
      const rtl = (root.current && isRtlAt(root.current, barId)) ?? getComputedStyle(e.currentTarget).direction === 'rtl';
      const to = keyTarget(drawnLayout(was, drawn, barId), specs, bar, e.key, rtl);
      moved = to && movedLayout(was, barId, spreadTarget(was, barId, to, drawn));
    }
    if (!moved) return;
    refocus.current = { id: barId, handle: e.currentTarget };
    pending.current = { id: barId, sequence: ++sequence.current, over: latest.current.source, toggled: floats };
    offer(moved);
  };

  const handlers = useStableHandlers(onKeyDown, bars);
  return { view, layout, announcement, handlers };
}

/**
 * One handler object per bar, the same across renders, calling the latest `key`. Stable, so the dock's
 * context for each bar does not change, and redraw every bar, on each frame of a drag. A bar no longer in `bars`
 * lets its handlers go.
 */
function useStableHandlers(
  key: (barId: string, e: ReactKeyboardEvent<HTMLElement>) => void,
  bars: readonly DockBar[],
): DockDrag['handlers'] {
  const on = useLatest(key);
  const made = useRef(new Map<string, DockHandleHandlers>());
  useEffect(() => {
    const ids = new Set(bars.map((b) => b.id));
    for (const id of made.current.keys()) if (!ids.has(id)) made.current.delete(id);
  }, [bars]);
  return useCallback((barId: string): DockHandleHandlers => {
    let got = made.current.get(barId);
    if (!got) {
      got = { onKeyDown: (e) => on.current(barId, e) };
      made.current.set(barId, got);
    }
    return got;
  }, [on]);
}
