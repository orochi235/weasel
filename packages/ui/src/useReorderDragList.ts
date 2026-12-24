import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode, PointerEvent as ReactPointerEvent, RefCallback, RefObject } from 'react';
import { swallowNextClick, type ControlDrag } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { gapByMidpoint, isNoopDrop, nudgeGap } from '@weasel-js/ui-input';
import { useKitSetting, useLatest } from '@weasel-js/react';
import { modKey, isInControlWithin, pastDragThreshold, type EventModifiers } from '@weasel-js/gestures';
import type { SelectModifiers, SelectPolicy } from '@weasel-js/select';
import { holdPointer } from './holdPointer';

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
  /** A refusal cancels reordering for the rest of the current press. */
  reorderRefused?: boolean;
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
   *  a drag across its seam reads on past the end rather than back at the start. Null where the point maps nowhere on the line, as while a
   *  transform flattens it: the drag keeps its last reading, and marks no drop before it has one. */
  pointer(client: { clientX: number; clientY: number }, about?: number): number | null;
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

/** The list hears no press itself: a drag starts from the handler `rowProps` gives, wherever its caller puts it. */
const NO_DRAGS: readonly ControlDrag[] = [];

/**
 * A `ref` for the list container, an `onPointerDown` for each row, and the
 * live {@link ReorderDragState}. The container ref is required, not optional
 * decoration: it is what the drop index is measured against and what the
 * drag runs on.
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

interface Point { x: number; y: number }
const client = (p: Point): { clientX: number; clientY: number } => ({ clientX: p.x, clientY: p.y });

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
 * Places the ghost of the row pressed at `at` on `pressed` so the point grabbed stays under the pointer. The handler may sit on a
 * handle inside the row rather than the row itself, so the row is the container's child holding it.
 */
function ghostPlacer(
  container: HTMLElement,
  rows: Pick<UseReorderDragListOptions, 'rowSelector' | 'groupSelector'>,
  pressed: Element,
  at: { x: number; y: number },
  ids: () => string[],
): (ev: { clientX: number; clientY: number }) => ReorderGhost {
  const rowEl = rowElements(container, rows).find((child) => child.contains(pressed)) ?? pressed;
  const row = rowEl.getBoundingClientRect();
  const grab = { x: at.x - row.left, y: at.y - row.top };
  return (ev) => ({ ids: ids(), left: ev.clientX - grab.x, top: ev.clientY - grab.y, width: row.width });
}

/** The line `opts` lays its rows along. */
const lineOf = (opts: UseReorderDragListOptions): ReorderLine => opts.line ?? screenLine(opts.axis === 'x');

/** The drop index for a pointer `at` along the line, for a row now at `sourceIndex`. */
function targetIndexAt(container: HTMLElement, opts: UseReorderDragListOptions, at: number, sourceIndex: number): number {
  const line = lineOf(opts);
  const [lo, hi] = unlockedSegment(opts.items, sourceIndex);
  const mids = rowElements(container, opts).map((row) => {
    const { start, length } = line.row(row);
    return start + length / 2;
  });
  return Math.max(lo, Math.min(gapByMidpoint(mids, at), hi));
}

/** What a list's drags work with. */
interface RowDragHost {
  container: RefObject<HTMLElement | null>;
  /** Whether a row is pressed: one drag at a time. */
  pressed: RefObject<boolean>;
  refused: RefObject<boolean>;
  /** The list's options as last rendered, its threshold settled. */
  opts: RefObject<UseReorderDragListOptions>;
  show(state: ReorderDragState): void;
}

/** The drag of the row `id`, pressed at `index` through a handler on `handle`. */
const rowDrag = ({ container: list, pressed, refused, opts, show }: RowDragHost, id: string, index: number, handle: Element): ControlDrag => ({
  id: 'list.row.reorder',
  label: 'Reorder',
  // Its threshold is the list's own, which a locked row's press never passes.
  opens: 'press',
  begin({ element, at: from, event }) {
    const container = list.current;
    if (!container || pressed.current || isInControlWithin(element, handle)) return null;
    pressed.current = true;
    refused.current = opts.current.reorderRefused === true;
    const letGo = holdPointer(container, event.pointerId);
    const mods = modsOf(event);
    const press = client(from);
    const threshold = opts.current.items[index]?.locked ? Number.POSITIVE_INFINITY : opts.current.threshold;
    // Rows can come and go above the grabbed one during the drag, so find it again rather than trust `index`.
    const sourceIndex = () => {
      const at = opts.current.items.findIndex((it) => it.id === id);
      return at < 0 ? index : at;
    };
    // Read from the press on, so each reading of a closed line unwraps about the one before.
    let along = lineOf(opts.current).pointer(press);
    const targetAt = (to: Point): number | null => {
      along = lineOf(opts.current).pointer(client(to), along ?? undefined) ?? along;
      return along === null ? null : targetIndexAt(container, opts.current, along, sourceIndex());
    };
    // Null until the press is a drag.
    let dragged: string[] | null = null;
    const ghostAt = ghostPlacer(container, opts.current, handle, from, () => dragged ?? []);
    const reaches = (to: Point): string[] | null => {
      if (dragged === null && pastDragThreshold(press, client(to), threshold)) {
        dragged = draggedIdsFor(opts.current.items, opts.current.selectedIds, id, sourceIndex());
      }
      return dragged;
    };
    const destination = (ids: string[], to: Point): number | null => {
      const { items } = opts.current;
      const at = indicesOf(items, ids);
      const target = targetAt(to);
      return target === null || at.length === 0 || at.length < ids.length || isNoopDrop(at, target, items.length) ? null : target;
    };
    let lastMove: Point | undefined;
    let previewIndex: number | null = null;
    const refresh = () => {
      if (refused.current || !dragged || !lastMove) return;
      const targetIndex = destination(dragged, lastMove);
      if (targetIndex === previewIndex) return;
      previewIndex = targetIndex;
      show({ draggedIds: dragged, targetIndex, ghost: ghostAt(client(lastMove)) });
    };
    const observer = new MutationObserver(refresh);
    const onScroll = ({ target }: Event) => {
      if (target instanceof Node && (target.contains(container) || container.contains(target))) refresh();
    };
    const doc = container.ownerDocument;
    return {
      move(to) {
        if (refused.current) return;
        const ids = reaches(to);
        if (!ids) return;
        if (!lastMove) {
          observer.observe(container, { attributes: true, childList: true, subtree: true });
          doc.addEventListener('scroll', onScroll, true);
        }
        lastMove = to;
        previewIndex = destination(ids, to);
        show({ draggedIds: ids, targetIndex: previewIndex, ghost: ghostAt(client(to)) });
      },
      end(_, release, why) {
        observer.disconnect();
        doc.removeEventListener('scroll', onScroll, true);
        letGo();
        pressed.current = false;
        if (release) {
          // Where an unseen release came is unknown, so it makes no drag of a press that was not one.
          const ids = why === 'missed' || refused.current ? dragged : reaches(release.at);
          const { onPress } = opts.current;
          if (ids && !refused.current) {
            const target = destination(ids, release.at);
            if (target !== null) opts.current.onReorder(ids, target);
          }
          // A press reports its row whether or not the document saw the release.
          else if (!ids && onPress) {
            onPress(id, mods);
            // The pointer was captured on the container, so the release's click may still reach the row,
            // which `onPress` has already reported.
            swallowNextClick(container, { keepDefault: true });
          }
        }
        show(IDLE);
      },
    };
  },
});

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
 * A press starts a control drag of the *container*, which owns the
 * rest of the gesture: a drag that leaves the list still tracks, a release
 * anywhere still drops, and a release the window never delivered still ends
 * the drag. It is the container's rather than the row's because rows come
 * and go as the list re-renders, and a drag must outlive the row it grabbed.
 */
export function useReorderDragList(opts: UseReorderDragListOptions): ReorderDragHandlers {
  const dragPx = useKitSetting('gestures.dragPx');
  const optsRef = useLatest({ ...opts, threshold: opts.threshold ?? dragPx });
  const containerRef = useRef<HTMLElement | null>(null);
  const pressedRef = useRef(false);
  const refusedRef = useRef(false);
  const [state, setState] = useState<ReorderDragState>(IDLE);

  useLayoutEffect(() => {
    if (opts.reorderRefused && pressedRef.current) {
      refusedRef.current = true;
      setState(IDLE);
    }
  }, [opts.reorderRefused]);

  const refCb = useCallback<RefCallback<HTMLElement>>((el) => {
    containerRef.current = el;
  }, []);

  const start = useControlDrags(containerRef, NO_DRAGS);

  const nudge = useCallback((id: string, index: number, delta: -1 | 1): boolean => {
    const { items, selectedIds, onReorder, reorderRefused } = optsRef.current;
    if (reorderRefused || items[index]?.locked) return false;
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
      onPointerDown: (e) => { start(e, [rowDrag({ container: containerRef, pressed: pressedRef, refused: refusedRef, opts: optsRef, show: setState }, id, index, e.currentTarget)]); },
    }),
    containerProps: {
      ref: refCb,
    },
    state,
  };
}
