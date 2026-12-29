import { useLayoutEffect, useRef, type RefObject } from 'react';
import { watchResize } from '@weasel-js/react';
import { layoutWidth } from '../Along/layoutWidth';

const SPREAD = 10;

/** Readings used to size the cell before playback shows them. */
export function readoutSamples(read: (playhead: number) => string, start: number, duration: number): readonly string[] {
  const samples = [read(start)];
  if (Number.isFinite(duration)) {
    samples.push(read(start + duration));
    for (let i = 1; i < SPREAD; i++) samples.push(read(start + duration * (i / SPREAD)));
  }
  return [...new Set(samples)];
}

/** Keep the widest measured reading in em so the reserve scales with the text. */
export function useReadoutWidth(): {
  cell: RefObject<HTMLSpanElement | null>;
  shown: RefObject<HTMLSpanElement | null>;
  samples: RefObject<HTMLSpanElement | null>;
} {
  const cell = useRef<HTMLSpanElement>(null);
  const shown = useRef<HTMLSpanElement>(null);
  const samples = useRef<HTMLSpanElement>(null);
  const widest = useRef(0);

  const measure = () => {
    if (!cell.current || !shown.current || !samples.current) return;
    const font = Number.parseFloat(getComputedStyle(cell.current).fontSize);
    const width = Math.max(layoutWidth(shown.current), layoutWidth(samples.current));
    const em = width / font;
    if (em > widest.current) {
      widest.current = em;
      cell.current.style.minInlineSize = `${em}em`;
    }
  };
  useLayoutEffect(measure);
  useLayoutEffect(() => watchResize([shown.current, samples.current], measure), []);
  return { cell, shown, samples };
}
