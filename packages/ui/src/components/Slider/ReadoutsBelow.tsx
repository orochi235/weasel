import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from 'react';
import { maxOf } from '@weasel-js/geom';
import s from './Slider.module.css';
import { GAP, staggerRows } from './staggerRows';
import { useResizeWatch } from './useResizeWatch';

export interface Readout {
  /** Its thumb's key, so its content keeps its state while its thumb is there. */
  key: string;
  /** Where along the track its thumb sits, 0–1. */
  fraction: number;
  content: ReactNode;
}

/** Steps each readout down to the first row where it overlaps nothing to its left, and sizes the row to hold them. */
function stagger(row: HTMLElement): void {
  const items = [...row.children] as HTMLElement[];
  for (const item of items) item.style.top = '0px';
  row.style.height = '';
  delete row.dataset.empty;
  // In the row's own px, so a rotated ancestor leaves them side by side. Each is centered on its left by a translate.
  const boxes = items.map((item) => ({ start: item.offsetLeft - item.offsetWidth / 2, width: item.offsetWidth, height: item.offsetHeight }));
  if (boxes.every((b) => b.width === 0)) {
    // A laid-out row with nothing in it takes no room; with no layout to measure (jsdom, a hidden panel) it keeps its own.
    if (row.offsetWidth > 0) row.dataset.empty = '';
    return;
  }
  const rowHeight = maxOf(boxes, (b) => b.height);
  const rows = staggerRows(boxes.map((b) => ({ start: b.start, end: b.start + b.width })), GAP);
  rows.forEach((at, i) => { items[i]!.style.top = `${at * rowHeight}px`; });
  row.style.height = `${(maxOf(rows) + 1) * rowHeight}px`;
}

/**
 * Each thumb's readout under it. A readout that would overlap one to its left steps down to the first row where
 * it fits, so thumbs close together keep every readout legible.
 */
export function ReadoutsBelow({ readouts, place }: { readouts: readonly Readout[]; place: (fraction: number) => CSSProperties }) {
  const ref = useRef<HTMLDivElement | null>(null);

  // Positions depend on rendered text widths, so they are measured and written after layout, every render.
  useLayoutEffect(() => {
    if (ref.current) stagger(ref.current);
  });

  // The row, for its width, and each readout, which can resize alone: a font loading, a custom readout's content.
  // Restaggered a frame later: the row's new height, written inside the observer, would be a ResizeObserver loop.
  const cancelDue = useRef<(() => void) | null>(null);
  useResizeWatch(() => (ref.current ? [ref.current, ...ref.current.children] : []), () => {
    const row = ref.current;
    const view = row?.ownerDocument.defaultView;
    if (!row || !view || cancelDue.current) return;
    const due = view.requestAnimationFrame(() => { cancelDue.current = null; stagger(row); });
    cancelDue.current = () => view.cancelAnimationFrame(due);
  });
  useLayoutEffect(() => () => {
    cancelDue.current?.();
    cancelDue.current = null;
  }, []);

  return (
    <div ref={ref} className={s.readoutsBelow}>
      {readouts.map((r) => (
        <span key={r.key} data-readout="below" className={s.readoutBelow} style={place(r.fraction)}>
          {r.content}
        </span>
      ))}
    </div>
  );
}
