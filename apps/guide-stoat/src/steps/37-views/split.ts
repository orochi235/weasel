import { useCallback, useRef, useState, type RefObject } from 'react';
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

/** A row of two panes with a seam between them, one of them sized by it. */
export interface Split {
  /** For the element holding both panes and the seam. */
  row: RefObject<HTMLDivElement | null>;
  /** The sized pane's width. */
  width: number;
  /** The seam's size, bounds, and edit callbacks, spread onto its `ResizeHandle`. */
  seam: {
    value: number;
    min: number;
    max: number;
    onInput: (width: number) => void;
    onChange: (width: number) => void;
    onCancel: () => void;
  };
}

// --8<-- [start:use-split]
/** Fits the sized pane into the measured row, as close to the `committed` width as the row allows. A drag shows its
 *  live width and hands the width it ends on to `commit`; a canceled drag, which gives back the clamped width it began
 *  at, keeps nothing. So the committed width itself is never rewritten by a narrow row, and a wider frame gives it
 *  back. The caller holds the committed width, so it can outlive the row. */
export function useSplit(range: PaneRange, committed: number, commit: (width: number) => void): Split {
  const row = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState<number | null>(null);
  const bounds = paneBounds(useElementSize(row).width, range);
  const width = clamp(live ?? committed, bounds.min, bounds.max);
  const onChange = useCallback((next: number) => {
    commit(next);
    setLive(null);
  }, [commit]);
  const onCancel = useCallback(() => { setLive(null); }, []);
  return { row, width, seam: { value: width, ...bounds, onInput: setLive, onChange, onCancel } };
}
// --8<-- [end:use-split]
