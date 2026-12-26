import { useRef, type RefObject } from 'react';
import { clamp } from '@weasel-js/geom';
import { useElementSize } from '@weasel-js/routing/react';
import { useRtl } from '../10-deps/useRtl';

/** The width of the kit's `ResizeHandle`, in CSS pixels. */
const SEAM = 4;

/** A pane's width before its seam is dragged, and how far the seam may go where there is room, in CSS pixels. */
export interface PaneRange {
  value: number;
  min: number;
  max: number;
}

// --8<-- [start:pane-bounds]
/** How far the seam may go in a row `rowWidth` wide. The pane across the seam keeps at least `range.min` too, and a
 *  row too narrow for both minimums is split in half. A row not measured yet, at 0, gives the full range. */
export function paneBounds(rowWidth: number, range: PaneRange): { min: number; max: number } {
  if (rowWidth === 0) return { min: range.min, max: range.max };
  const room = Math.max(0, Math.floor(rowWidth) - SEAM);
  const min = Math.min(range.min, Math.floor(room / 2));
  return { min, max: Math.max(min, Math.min(range.max, room - range.min)) };
}
// --8<-- [end:pane-bounds]

/** A row of two panes with a seam between them, one of them sized by it. */
export interface Split {
  /** For the element holding both panes and the seam. */
  row: RefObject<HTMLDivElement | null>;
  /** The sized pane's width. */
  width: number;
  /** The width the row leaves the other pane, or 0 before the row is measured. */
  rest: number;
  /** The seam's size, bounds, and direction, for its `ResizeHandle`. */
  seam: { value: number; min: number; max: number; invert: boolean };
}

/** Fits the sized pane into the measured row, as close to the `dragged` width as the row allows. The dragged width
 *  itself is never rewritten, so a wider frame gives it back. `sized` says which pane the seam sizes: the `leading`
 *  one, first in the row, or the `trailing` one. A right-to-left row lays the leading pane out on the right, so which
 *  way the seam grows it is read from the row's direction. */
export function useSplit(range: PaneRange, dragged: number, sized: 'leading' | 'trailing'): Split {
  const row = useRef<HTMLDivElement>(null);
  const rowWidth = useElementSize(row).width;
  const bounds = paneBounds(rowWidth, range);
  const width = clamp(dragged, bounds.min, bounds.max);
  const rest = rowWidth === 0 ? 0 : Math.max(0, Math.floor(rowWidth) - SEAM - width);
  // `ResizeHandle` is physical: `invert` grows the pane as the seam moves left, as a pane on the seam's right grows.
  const invert = (sized === 'trailing') !== useRtl(row);
  return { row, width, rest, seam: { value: width, ...bounds, invert } };
}
