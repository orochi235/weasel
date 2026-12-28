import { type CSSProperties, type ReactNode, useLayoutEffect, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import { hasLayout } from './hasLayout';
import s from './Slider.module.css';
import { fitTrack } from './fitTrack';
import { GAP, staggerRows } from './staggerRows';
import { useResizeWatch, type WatchedElements } from './useResizeWatch';

export interface Readout {
  /** Its thumb's key, so its content keeps its state while its thumb is there. */
  key: string;
  /** Where along the track its thumb sits, 0–1. */
  fraction: number;
  content: ReactNode;
}

/** Whether a laid-out readout draws anything: one with no width, as a `renderReadout` that renders nothing leaves it, is
 *  not shown. */
export const isShown = (el: HTMLElement): boolean => el.offsetWidth > 0;

/** The track's outer edges in the row's own px, which its margins put in line with the rail. */
function trackEdges(row: HTMLElement): { left: number; right: number } {
  const { marginLeft, marginRight } = getComputedStyle(row);
  return { left: -(Number.parseFloat(marginLeft) || 0), right: row.offsetWidth + (Number.parseFloat(marginRight) || 0) };
}

/** Moves each readout in from the track's ends, then steps it down to the first row where it overlaps nothing to its
 *  left, and sizes the row to hold them. */
function stagger(row: HTMLElement): void {
  const items = [...row.children] as HTMLElement[];
  for (const item of items) {
    item.style.top = '0px';
    item.style.marginLeft = '0px';
  }
  row.style.height = '';
  delete row.dataset.empty;
  const shown = items.filter(isShown);
  if (shown.length === 0) {
    // A laid-out row with nothing in it takes no room; with no layout to measure (jsdom, a hidden panel) it keeps its own.
    if (hasLayout(row)) row.dataset.empty = '';
    return;
  }
  const edges = trackEdges(row);
  // In the row's own px, so a rotated ancestor leaves them side by side. Each is centered on its left by a translate.
  const boxes = shown.map((item) => {
    const width = item.offsetWidth;
    const centered = item.offsetLeft - width / 2;
    const start = fitTrack(centered, width, edges);
    return { start, end: start + width, shift: start - centered, height: item.offsetHeight };
  });
  const rows = staggerRows(boxes, GAP);
  const heights: number[] = [];
  rows.forEach((index, i) => {
    heights[index] = Math.max(heights[index] ?? 0, boxes[i]!.height);
  });
  let height = 0;
  const tops = heights.map((size) => {
    const top = height;
    height += size;
    return top;
  });
  shown.forEach((item, i) => {
    item.style.top = `${tops[rows[i]!]!}px`;
    item.style.marginLeft = `${boxes[i]!.shift}px`;
  });
  row.style.height = `${height}px`;
}

/** {@link useResizeWatch}, calling `onResize` a frame after the resize, once however many it hears in that frame: for a
 *  caller whose answer resizes what it watches, which inside the observer would be a ResizeObserver loop. */
export function useResizeWatchLater(elements: () => WatchedElements, onResize: () => void): void {
  const latest = useLatest(onResize);
  const cancelDue = useRef<(() => void) | null>(null);
  useResizeWatch(elements, (els) => {
    const view = els.find((el) => el !== null)?.ownerDocument.defaultView;
    if (!view || cancelDue.current) return;
    const due = view.requestAnimationFrame(() => { cancelDue.current = null; latest.current(); });
    cancelDue.current = () => view.cancelAnimationFrame(due);
  });
  useLayoutEffect(() => () => {
    cancelDue.current?.();
    cancelDue.current = null;
  }, []);
}

/**
 * Each thumb's readout under it. A readout that would overlap one to its left steps down to the first row where
 * it fits, so thumbs close together keep every readout legible. One that would pass an end of the track moves in to it.
 */
export function ReadoutsBelow({ readouts, place }: { readouts: readonly Readout[]; place: (fraction: number) => CSSProperties }) {
  const ref = useRef<HTMLDivElement | null>(null);

  // Positions depend on rendered text widths, so they are measured and written after layout, every render.
  useLayoutEffect(() => {
    if (ref.current) stagger(ref.current);
  });

  // The row, for its width, and each readout, which can resize alone: a font loading, a custom readout's content.
  // Restaggered a frame later: the row's new height, written inside the observer, would be a ResizeObserver loop.
  useResizeWatchLater(() => (ref.current ? [ref.current, ...ref.current.children] : []), () => {
    if (ref.current) stagger(ref.current);
  });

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
