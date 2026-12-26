import { useRef, useState, type RefObject } from 'react';
import { clamp } from '@weasel-js/geom';
import { useElementSize } from '@weasel-js/routing/react';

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

/** The width a seam settled on, held by whoever must keep it: by default the hook itself, or an owner that outlives
 *  the row, as a tab does. */
export interface HeldWidth {
  settled: number;
  settle(width: number): void;
}

/** A row of two panes with a seam between them, one of them sized by it. */
export interface Split {
  /** For the element holding both panes and the seam. */
  row: RefObject<HTMLDivElement | null>;
  /** The sized pane's width. */
  width: number;
  /** The seam's size, bounds, direction, and edit callbacks, for its `ResizeHandle`. */
  seam: {
    value: number;
    min: number;
    max: number;
    invert: boolean;
    onInput(width: number): void;
    onChange(width: number): void;
    onCancel(): void;
  };
}

/**
 * Fits the sized pane into the measured row, as close to the width last settled on as the row allows. A drag shows
 * its live width without settling it; letting go settles it, and a drag given up (Escape, or a release in place)
 * goes back to the width settled before. The settled width itself is never rewritten by a narrow row, so a wider
 * frame gives it back: a drag starts from the width drawn, which a narrow row clamps, and a cancel hands that start
 * back, which only clears the live width. `sized` says which pane the seam sizes: the `leading` one, first in the
 * row, or the `trailing` one. `ResizeHandle` reads the row's direction itself, so a right-to-left row, where the
 * panes trade sides, needs nothing more.
 */
export function useSplit(range: PaneRange, sized: 'leading' | 'trailing', held?: HeldWidth): Split {
  const row = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState(range.value);
  const [live, setLive] = useState<number | null>(null);
  const settled = held ? held.settled : own;
  const settle = held ? held.settle : setOwn;
  const bounds = paneBounds(useElementSize(row).width, range);
  const width = clamp(live ?? settled, bounds.min, bounds.max);
  return {
    row,
    width,
    seam: {
      value: width,
      ...bounds,
      invert: sized === 'trailing',
      onInput: setLive,
      onChange: (next) => {
        setLive(null);
        settle(next);
      },
      onCancel: () => setLive(null),
    },
  };
}
