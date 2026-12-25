import type { Span } from '@weasel-js/ui-input';
import { edgeScrollBoxes, scrollAxisOf } from './edgeScrollBoxes';
import type { EdgeAutoScrollRun, StartEdgeAutoScroll } from './useEdgeAutoScroll';

/** A drop's segment of the list: the rows `lo` up to `hi` of `count`, between the locked rows around it. */
export interface DropSegment {
  lo: number;
  hi: number;
  count: number;
}

/**
 * Where the rows a drag can drop among lie along the screen's `axis`, by `rows` drawn in list order: bounded on a side
 * only where a locked row walls the segment there, since past the list's own ends there is nothing to keep a scroll
 * from. Null with no rows drawn for it.
 */
export function segmentWall(rows: readonly Element[], { lo, hi, count }: DropSegment, axis: 'x' | 'y'): Span | null {
  const drawn = rows.slice(lo, hi).map((row) => row.getBoundingClientRect());
  if (drawn.length === 0) return null;
  const starts = drawn.map((r) => (axis === 'y' ? r.top : r.left));
  const ends = drawn.map((r) => (axis === 'y' ? r.bottom : r.right));
  return {
    from: lo > 0 ? Math.min(...starts) : Number.NEGATIVE_INFINITY,
    to: hi < count ? Math.max(...ends) : Number.POSITIVE_INFINITY,
  };
}

/** What a reorder drag's edge scroll reads as it runs. */
export interface ReorderScrollReads {
  /** The pointer in client space, or null while the drag is refused or has no reading. */
  pointer(): { x: number; y: number } | null;
  /** The list's rows as drawn, in list order. */
  rows(): readonly Element[];
  /** The segment the dragged rows may drop in. */
  segment(): DropSegment;
  /** A box scrolled under the pointer. */
  onScroll(): void;
}

/**
 * Starts the edge scroll of a reorder drag in `container`, along `axis`, or for a list laid along a line of its own,
 * along the screen axis its nearest scrolling box runs on.
 */
export function startReorderScroll(
  start: StartEdgeAutoScroll, container: Element, axis: 'x' | 'y' | 'line', reads: ReorderScrollReads,
): EdgeAutoScrollRun {
  const on = axis === 'line' ? scrollAxisOf(container) : axis;
  const boxes = edgeScrollBoxes(container, on);
  return start({
    boxes: () => boxes,
    pointer: () => reads.pointer()?.[on] ?? null,
    wall: () => segmentWall(reads.rows(), reads.segment(), on),
    onScroll: reads.onScroll,
  });
}
