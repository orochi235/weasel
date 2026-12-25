import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { cssPx, observeLaidOut } from '@weasel-js/react';
import { watchStyled } from '../Along/useItemLengths';
import { swatchesIn } from './SwatchButton';

/** What the rings are spaced by: a swatch's size across and the gap between two along a ring, read off the first
 *  swatch drawn, and how thick each palette's lead is. */
export interface SwatchMetrics {
  size: number;
  gap: number;
  leads: readonly number[];
}

const sameMetrics = (a: SwatchMetrics, b: SwatchMetrics): boolean =>
  a.size === b.size && a.gap === b.gap && a.leads.join() === b.leads.join();

/** The metrics under `root`, and the elements they were read off. */
function readMetrics(root: HTMLElement | null): { metrics: SwatchMetrics; read: Element[] } {
  const groups = [...(root?.querySelectorAll(':scope > [role="group"]') ?? [])];
  // A swatch of the rings' own: a lead may hold a palette of its own, drawn at another size.
  const swatch = groups.flatMap(swatchesIn)[0];
  const ring = swatch?.parentElement;
  const leadEls = groups.map((group) => group.querySelector<HTMLElement>('[data-ring-item="lead"]'));
  const leads = leadEls.map((lead) => lead?.offsetHeight ?? 0);
  const metrics = { size: swatch?.offsetHeight ?? 0, gap: ring ? cssPx(getComputedStyle(ring).columnGap) : 0, leads };
  return { metrics, read: [swatch, ...leadEls].filter((el): el is HTMLElement => el != null) };
}

/** {@link SwatchMetrics} under `root`, read after every commit and again when a swatch or lead it was read off
 *  resizes on its own, as a lead does when an image in it loads, or an attribute changes on `root` or an ancestor, as a
 *  theme switch that changes only the gap does. */
export function useSwatchMetrics(root: RefObject<HTMLElement | null>): SwatchMetrics {
  const [metrics, setMetrics] = useState<SwatchMetrics>({ size: 0, gap: 0, leads: [] });
  const observer = useRef<ResizeObserver | null>(null);
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(() => {
      const { metrics: next } = readMetrics(root.current);
      setMetrics((prev) => (sameMetrics(prev, next) ? prev : next));
    });
    observer.current = watch;
    return () => {
      watch.disconnect();
      observer.current = null;
    };
  }, [root]);
  useLayoutEffect(() => {
    if (root.current === null) return;
    return watchStyled(root.current, () => {
      const { metrics: next } = readMetrics(root.current);
      setMetrics((prev) => (sameMetrics(prev, next) ? prev : next));
    });
  }, [root]);
  // A lead like the palette picker changes thickness with no prop saying so, so every commit looks again.
  useLayoutEffect(() => {
    const measure = (): void => {
      const { metrics: next, read } = readMetrics(root.current);
      setMetrics((prev) => (sameMetrics(prev, next) ? prev : next));
      const watch = observer.current;
      if (watch === null) return;
      watch.disconnect();
      for (const el of read) observeLaidOut(watch, el);
    };
    measure();
  });
  return metrics;
}
