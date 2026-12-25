import { useLayoutEffect, useState, type RefObject } from 'react';
import { observeLaidOut } from '@weasel-js/react';

const NONE: readonly number[] = [];

/**
 * The drawn width of each SVG `<text>` under `root`, in document order and the SVG's own units: measured whenever
 * `labels` changes while `measuring`, once web fonts land, and whenever a label's drawn box resizes, as when a hidden
 * chart is shown or a theme's font size changes. 0, or no entry, for a label that cannot be measured yet.
 *
 * `labels` lists every `<text>` under `root`; an `id` changes when its element does.
 */
export function useTextWidths(
  root: RefObject<SVGElement | null>,
  labels: readonly { id: string | number; text: string }[],
  measuring = true,
): readonly number[] {
  const [widths, setWidths] = useState(NONE);
  const key = measuring ? JSON.stringify(labels.map(({ id, text }) => [id, text])) : '';
  useLayoutEffect(() => {
    if (!measuring) return;
    const texts = [...root.current?.querySelectorAll('text') ?? []];
    const measure = (): void => {
      const next = texts.map((el) => (typeof el.getComputedTextLength === 'function' ? el.getComputedTextLength() : 0));
      setWidths((prev) => (prev.length === next.length && prev.every((w, i) => w === next[i]) ? prev : next));
    };
    measure();
    let live = true;
    // A web font landing after the first measure changes every width.
    document.fonts?.ready.then(() => { if (live) measure(); });
    const resized = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (resized) for (const el of texts) observeLaidOut(resized, el);
    return () => {
      live = false;
      resized?.disconnect();
    };
  }, [measuring, key, root]);
  return widths;
}
