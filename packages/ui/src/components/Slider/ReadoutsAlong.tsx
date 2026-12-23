import { useLayoutEffect, useRef, type CSSProperties, type ReactElement, type ReactNode } from 'react';
import on from '../Along/onRun.module.css';
import s from './Slider.module.css';
import { alongBoxOf } from './alongBox';
import { stackAlong } from './stackAlong';
import { GAP } from './staggerRows';
import { useResizeWatch } from './useResizeWatch';

/** Each readout at its `g` along a curve, below the track and tipped to it, stepping down a row where two would overlap. */
export function ReadoutsAlong({ readouts, place }: {
  readouts: readonly { key: string; g: number; content: ReactNode }[];
  place: (g: number) => CSSProperties;
}): ReactElement {
  const ref = useRef<HTMLDivElement | null>(null);

  // Rows depend on where the readouts render and how big they are, so they are measured at the first row and written
  // after layout, every render, and again whenever a readout's size or the track's metrics change without one.
  const restack = () => {
    const items = [...(ref.current?.querySelectorAll<HTMLElement>(':scope > [data-readout]') ?? [])];
    for (const el of items) el.style.setProperty('--drop', '0px');
    // A readout with nothing to measure (empty, or no layout at all) has nothing to avoid; the rest stack without it.
    const placed = items.flatMap((el) => {
      const box = alongBoxOf(el);
      return box ? [{ el, box }] : [];
    });
    stackAlong(placed.map((p) => p.box), GAP).forEach((drop, i) => {
      placed[i]!.el.style.setProperty('--drop', `${drop}px`);
    });
  };
  useLayoutEffect(restack);
  // Among the children, the reach probe resizes with the track's metrics, which move every readout without resizing one.
  useResizeWatch(() => [...(ref.current?.children ?? [])], restack);

  return (
    <div ref={ref} className={s.readoutsAlong}>
      <span className={s.readoutsReach} aria-hidden="true" />
      {readouts.map((r) => (
        <span key={r.key} data-readout="below" className={`${s.readoutAlong} ${on.onRun}`} style={place(r.g)}>
          {r.content}
        </span>
      ))}
    </div>
  );
}
