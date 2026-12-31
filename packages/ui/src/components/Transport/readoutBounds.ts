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

/** How far, as a fraction, the same samples may measure apart in em and still be in one face. */
const SAME_FACE = 0.001;

/** Keep the widest measured reading in em so the reserve scales with the text, for as long as the text's face lasts. */
export function useReadoutWidth(): {
  cell: RefObject<HTMLSpanElement | null>;
  shown: RefObject<HTMLSpanElement | null>;
  samples: RefObject<HTMLSpanElement | null>;
} {
  const cell = useRef<HTMLSpanElement>(null);
  const shown = useRef<HTMLSpanElement>(null);
  const samples = useRef<HTMLSpanElement>(null);
  const widest = useRef(0);
  const sampled = useRef({ text: '', em: 0 });

  const measure = () => {
    if (!cell.current || !shown.current || !samples.current) return;
    const font = Number.parseFloat(getComputedStyle(cell.current).fontSize);
    const last = sampled.current;
    const now = { text: samples.current.textContent ?? '', em: layoutWidth(samples.current) / font };
    sampled.current = now;
    // A face that loads after mount, or a theme's own, makes what the old one measured the wrong width to hold.
    if (now.text === last.text && Math.abs(now.em - last.em) > last.em * SAME_FACE) widest.current = 0;
    const em = Math.max(layoutWidth(shown.current) / font, now.em);
    if (em > widest.current) {
      widest.current = em;
      cell.current.style.minInlineSize = `${em}em`;
    }
  };
  useLayoutEffect(measure);
  useLayoutEffect(() => watchResize([shown.current, samples.current], measure), []);
  return { cell, shown, samples };
}
