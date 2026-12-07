import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode, PointerEvent as ReactPointerEvent, RefCallback } from 'react';
import { startThresholdDrag, swallowNextClick, type ThresholdDragHandle } from '@weasel-js/routing';
import { gapByMidpoint, isNoopDrop, nudgeGap } from '@weasel-js/ui-input';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { modKey, isInControlWithin, isPrimaryPress, pressedElementOf, type EventModifiers } from '@weasel-js/gestures';
import type { SelectModifiers, SelectPolicy } from '@weasel-js/select';

/** One row in a reorderable list. */
export interface ReorderItem {
  id: string;
  label: ReactNode;
  /** Locked rows cannot be dragged, cannot be crossed by drops, and
   *  never combine with other rows in a multi-selection. */
  locked?: boolean;
}

/**
 * Options for {@link useReorderDragList}. `onReorder` receives the dragged ids
 * and the index they were dropped at, measured against the pre-drag `items`.
 * A drop is canceled when any dragged id has left `items` during the drag.
 */
export interface UseReorderDragListOptions {
  items: ReorderItem[];
  selectedIds: string[];
  onReorder(ids: string[], targetIndex: number): void;
  /** A press that was released without ever engaging a drag — the click a
   *  list row means by it. Fires for locked rows too, which can be selected
   *  but not dragged. Modifiers are read at press, not at release. When this
   *  is given, the DOM click that follows the press is dropped, so a row that
   *  also handles `click` sees one press, not two. A press that starts on a
   *  control inside the row (a toggle) is left to the control. */
  onPress?(id: string, mods: EventModifiers): void;
  /** Pointer-move distance (px) before pending drag engages. Default the `gestures.dragPx` kit setting, else `DRAG_THRESHOLD_PX`. */
  threshold?: number;
  /** Selector matching the container's children that are rows, for a list
   *  that interleaves other elements (a table's detail rows). Default: every
   *  child is a row. A child it matches is a row even when marked
   *  {@link REORDER_SKIP}, such as an `ItemList`'s cut taken as a drop slot of
   *  its own. */
  rowSelector?: string;
  /** Selector matching the container's children that only wrap rows (a run of
   *  rows in a group of its own), so each one's children are rows of this
   *  list. */
  groupSelector?: string;
  /** Which way the rows run: `'y'`, a column, by default; `'x'` for a row of tabs. */
  axis?: 'x' | 'y';
  /** Measures the rows and the pointer along a line of the list's own instead of `axis`, such as a curve the rows lie
   *  along: where each row starts on it and how long it is, and how far along it the pointer is. */
  line?: ReorderLine;
}

/** A line rows are laid along, measured as {@link UseReorderDragListOptions.line} reads it. */
export interface ReorderLine {
  row(el: HTMLElement): { start: number; length: number };
  /** `about` is where the drag's last reading put the pointer, absent on its first: a closed line unwraps about it, so
   *  a drag across its seam reads on past the end rather than back at the start. */
  pointer(client: { clientX: number; clientY: number }, about?: number): number;
}

/** The modifiers an event carries, as a press reports them. */
export function modsOf(e: EventModifiers): EventModifiers {
  return { shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey };
}

/** A list's convention: Cmd toggles a row (Ctrl off Apple platforms), shift ranges from the anchor. */
export const listKeys = (): Pick<SelectPolicy, 'toggle' | 'range'> => ({ toggle: modKey(), range: 'shift' });

/** A press's modifiers as `@weasel-js/select` reads them. */
export function selectModifiers(mods: EventModifiers): SelectModifiers {
  return { shift: mods.shiftKey, meta: mods.metaKey, ctrl: mods.ctrlKey };
}

/**
 * Where a drag's ghost goes: the dragged rows, drawn again with their top-left
 * at a client-space point, so the row that was grabbed stays under the pointer
 * where it was picked up. `width` is the grabbed row's.
 */
export interface ReorderGhost {
  ids: readonly string[];
  left: number;
  top: number;
  width: number;
}

/**
 * Live drag state for rendering feedback: which ids are being dragged, the
 * insertion index the drop would use (`null` where releasing would leave them
 * in place), and where their ghost goes. All `null` when no drag is engaged.
 */
export interface ReorderDragState {
  draggedIds: string[] | null;
  targetIndex: number | null;
  ghost: ReorderGhost | null;
}

const IDLE: ReorderDragState = { draggedIds: null, targetIndex: null, ghost: null };

/**
 * A `ref` for the list container, an `onPointerDown` for each row, and the
 * live {@link ReorderDragState}. The container ref is required, not optional
 * decoration: it is what the drop index is measured against and what the
 * pointer session is opened on.
 */
export interface ReorderDragHandlers {
  rowProps(id: string, index: number): { onPointerDown(e: ReactPointerEvent): void };
  containerProps: {
    ref: RefCallback<HTMLElement>;
  };
  state: ReorderDragState;
  /**
   * Move the row at `index` one place up (`-1`) or down (`1`) — the keyboard
   * reorder. It moves what a drag of that row would: the whole selection if
   * the row is in it, else the row alone, never across a locked row. Calls
   * `onReorder` and returns `true`, or returns `false` when nothing can move.
   */
  nudge(id: string, index: number, delta: -1 | 1): boolean;
}

/**
 * The half-open run of indices a row at `sourceIndex` may be dropped into:
 * bounded by the nearest locked row above and below it, so a locked row is a
 * wall in both directions rather than a global ceiling.
 */
function unlockedSegment(items: readonly ReorderItem[], sourceIndex: number): [number, number] {
  let lo = 0;
  for (let i = sourceIndex - 1; i >= 0; i--) {
    if (items[i]?.locked) { lo = i + 1; break; }
  }
  let hi = items.length;
  for (let i = sourceIndex + 1; i < items.length; i++) {
    if (items[i]?.locked) { hi = i; break; }
  }
  return [lo, hi];
}

/** The screen's own axis as a {@link ReorderLine}: x across a row of tabs, else y down a column. */
function screenLine(across: boolean): ReorderLine {
  return {
    row: (el) => {
      const r = el.getBoundingClientRect();
      return across ? { start: r.left, length: r.width } : { start: r.top, length: r.height };
    },
    pointer: (client) => (across ? client.clientX : client.clientY),
  };
}

/** Marks a child of a reorderable list's container that is not one of its rows, such as an overlay drawn among them,
 *  unless the list's `rowSelector` names it. */
export const REORDER_SKIP = 'data-reorder-skip';

function rowElements(
  container: HTMLElement,
  { rowSelector, groupSelector }: Pick<UseReorderDragListOptions, 'rowSelector' | 'groupSelector'>,
): HTMLElement[] {
  const children = Array.from(container.children)
    .filter((el) => !el.hasAttribute(REORDER_SKIP) || (rowSelector !== undefined && el.matches(rowSelector)));
  const rows = groupSelector
    ? children.flatMap((el) => (el.matches(groupSelector) ? Array.from(el.children) : [el]))
    : children;
  return (rowSelector ? rows.filter((el) => el.matches(rowSelector)) : rows) as HTMLElement[];
}

/** What a drag of the row at `index` carries: the selection within its segment if the row is selected, else the row. */
function draggedIdsFor(
  items: readonly ReorderItem[],
  selectedIds: readonly string[],
  id: string,
  index: number,
): string[] {
  const [lo, hi] = unlockedSegment(items, index);
  return (selectedIds.includes(id) ? [...selectedIds] : [id]).filter((x) => {
    const i = items.findIndex((it) => it.id === x);
    return i >= lo && i < hi;
  });
}

/** Where `ids` stand in `items`; an id not there is left out. */
function indicesOf(items: readonly ReorderItem[], ids: readonly string[]): number[] {
  return ids.map((id) => items.findIndex((it) => it.id === id)).filter((i) => i >= 0);
}

/**
 * Places the ghost of the row pressed by `e` so the point grabbed stays under the pointer. The handler may sit on a
 * handle inside the row rather than the row itself, so the row is the container's child holding it.
 */
function ghostPlacer(
  container: HTMLElement,
  rows: Pick<UseReorderDragListOptions, 'rowSelector' | 'groupSelector'>,
  e: ReactPointerEvent,
  ids: () => string[],
): (ev: { clientX: number; clientY: number }) => ReorderGhost {
  const pressed = e.currentTarget as Element;
  const rowEl = rowElements(container, rows).find((child) => child.contains(pressed)) ?? pressed;
  const row = rowEl.getBoundingClientRect();
  // eslint-disable-next-line no-restricted-syntax -- the ghost is placed at a client point, which DragGhost maps into its seat.
  const grab = { x: e.clientX - row.left, y: e.clientY - row.top };
  return (ev) => ({ ids: ids(), left: ev.clientX - grab.x, top: ev.clientY - grab.y, width: row.width });
}

/**
 * Drag-to-reorder for a list of rows, a column by default or a row with `axis: 'x'`. Dragging a row that is part of
 * the current selection drags the whole selection; dragging any other row
 * drags just that row. Locked rows can neither be dragged nor crossed by a
 * drop. A drop that would leave a contiguous block where it already is does
 * not call `onReorder`.
 *
 * The rows are the container's children, whatever they are. A row's
 * `onPointerDown` can go on the whole row or on a handle inside it.
 *
 * A press opens a `startThresholdDrag` on the *container*, which owns the
 * rest of the gesture: a drag that leaves the list still tracks, a release
 * anywhere still drops, and a release the window never delivered still ends
 * the drag. The container is the origin rather than the row because rows come
 * and go as the list re-renders, and a drag must outlive the row it grabbed.
 */
export function useReorderDragList(opts: UseReorderDragListOptions): ReorderDragHandlers {
  const dragPx = useKitSetting('gestures.dragPx');
  const optsRef = useLatest({ ...opts, threshold: opts.threshold ?? dragPx });
  const containerRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<ThresholdDragHandle | null>(null);
  const [state, setState] = useState<ReorderDragState>(IDLE);

  useEffect(() => () => { dragRef.current?.cancel(); }, []);

  const lineOf = useCallback((): ReorderLine => optsRef.current.line ?? screenLine(optsRef.current.axis === 'x'), [optsRef]);

  /** The drop index for a pointer `at` along the line. */
  const computeTargetIndex = useCallback((at: number, sourceIndex: number): number => {
    const line = lineOf();
    const [lo, hi] = unlockedSegment(optsRef.current.items, sourceIndex);
    const c = containerRef.current;
    if (!c) return lo;
    const mids = rowElements(c, optsRef.current).map((row) => {
      const { start, length } = line.row(row);
      return start + length / 2;
    });
    const raw = gapByMidpoint(mids, at);
    return Math.max(lo, Math.min(raw, hi));
  }, [optsRef, lineOf]);

  const refCb = useCallback<RefCallback<HTMLElement>>((el) => {
    containerRef.current = el;
  }, []);

  const reset = useCallback(() => {
    dragRef.current = null;
    setState(IDLE);
  }, []);

  const onPointerDownRow = useCallback((id: string, index: number, e: ReactPointerEvent) => {
    const container = containerRef.current;
    if (!container || dragRef.current || !isPrimaryPress(e)) return;
    if (isInControlWithin(pressedElementOf(e.nativeEvent), e.currentTarget as Element)) return;

    const mods: EventModifiers = {
      shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, altKey: e.altKey,
    };
    let draggedIds: string[] = [];
    // Rows can come and go above the grabbed one during the drag, so find it again rather than trust `index`.
    const sourceIndex = () => {
      const at = optsRef.current.items.findIndex((it) => it.id === id);
      return at < 0 ? index : at;
    };
    // Read from the press on, so each reading of a closed line unwraps about the one before.
    let along = lineOf().pointer(e);
    const pointerAt = (ev: { clientX: number; clientY: number }): number => (along = lineOf().pointer(ev, along));
    const liveTarget = (ev: { clientX: number; clientY: number }): number | null => {
      const t = computeTargetIndex(pointerAt(ev), sourceIndex());
      const { items } = optsRef.current;
      return isNoopDrop(indicesOf(items, draggedIds), t, items.length) ? null : t;
    };
    const ghostAt = ghostPlacer(container, optsRef.current, e, () => draggedIds);

    dragRef.current = startThresholdDrag(e, {
      origin: container,
      // A locked row still opens a drag so its release reaches `onPress`, and
      // a threshold nothing can cross is what keeps it from ever engaging.
      threshold: optsRef.current.items[index]?.locked
        ? Number.POSITIVE_INFINITY
        : optsRef.current.threshold,
      // A press reports its row whether or not the document saw the release.
      missedRelease: 'click',
      onStart: (ev) => {
        draggedIds = draggedIdsFor(optsRef.current.items, optsRef.current.selectedIds, id, sourceIndex());
        setState({ draggedIds, targetIndex: liveTarget(ev), ghost: ghostAt(ev) });
      },
      onMove: (ev) => {
        setState({ draggedIds, targetIndex: liveTarget(ev), ghost: ghostAt(ev) });
      },
      onEnd: (ev) => {
        const { items } = optsRef.current;
        const at = indicesOf(items, draggedIds);
        // A dragged row the list dropped mid-drag leaves the drop aimed at rows that are no longer the ones grabbed.
        const gone = at.length === 0 || at.length < draggedIds.length;
        const drop = computeTargetIndex(pointerAt(ev), sourceIndex());
        if (!gone && !isNoopDrop(at, drop, items.length)) optsRef.current.onReorder(draggedIds, drop);
        reset();
      },
      onClick: () => {
        const { onPress } = optsRef.current;
        if (onPress) {
          onPress(id, mods);
          // The session captured the pointer on the container, so the release's click may still reach the row,
          // which `onPress` has already reported.
          swallowNextClick(container, { keepDefault: true });
        }
        reset();
      },
      // Every cancel reason — the browser's, a lost capture, an unmount —
      // says the gesture was interrupted rather than aimed, so the rows stay
      // where they were.
      onCancel: reset,
    });
  }, [computeTargetIndex, lineOf, reset, optsRef]);

  const nudge = useCallback((id: string, index: number, delta: -1 | 1): boolean => {
    const { items, selectedIds, onReorder } = optsRef.current;
    if (items[index]?.locked) return false;
    const ids = draggedIdsFor(items, selectedIds, id, index);
    const at = indicesOf(items, ids);
    const target = nudgeGap(at, delta, items.length);
    const [lo, hi] = unlockedSegment(items, index);
    if (target === null || target < lo || target > hi || isNoopDrop(at, target, items.length)) return false;
    onReorder(ids, target);
    return true;
  }, [optsRef]);

  return {
    nudge,
    rowProps: (id, index) => ({
      onPointerDown: (e) => onPointerDownRow(id, index, e),
    }),
    containerProps: {
      ref: refCb,
    },
    state,
  };
}
