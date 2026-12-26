import { useLayoutEffect, useState, type RefObject } from 'react';
import { observeLaidOut } from '@weasel-js/react';

const NONE: TextMetrics = { widths: [], fontSizes: [] };

/** What {@link useTextMetrics} measures of each label, in document order and the SVG's own units. */
export interface TextMetrics {
  /** Each label's drawn width. */
  widths: readonly number[];
  /** Each label's font size, its vertical extent's measure. */
  fontSizes: readonly number[];
}

/** The font size a label row falls back to where nothing can be measured: the theme's default `--wzl-font-size-2xs`. */
const FALLBACK_FONT = 10;

/**
 * The height of a row holding one line of labels at `fontSize` (the largest {@link TextMetrics.fontSizes} entry), and
 * the baseline's depth into it. 0, for labels not measured, reads as the default 10px font: a 13-unit row with its
 * baseline 11 down.
 */
export function labelRowFor(fontSize: number): { height: number; baseline: number } {
  const size = fontSize > 0 ? fontSize : FALLBACK_FONT;
  return { height: (size * 13) / 10, baseline: (size * 11) / 10 };
}

/**
 * The drawn width and font size of each SVG `<text>` under `root`, in document order and the SVG's own units: measured
 * whenever `labels` changes while `measuring`, once web fonts land, and whenever a label's drawn box resizes, as when
 * a hidden chart is shown or a theme's font size changes. 0, or no entry, for a label that cannot be measured yet.
 *
 * `labels` lists every `<text>` under `root`; an `id` changes when its element does.
 */
export function useTextMetrics(
  root: RefObject<SVGElement | null>,
  labels: readonly { id: string | number; text: string }[],
  measuring = true,
): TextMetrics {
  const [metrics, setMetrics] = useState(NONE);
  const key = measuring ? JSON.stringify(labels.map(({ id, text }) => [id, text])) : '';
  useLayoutEffect(() => {
    if (!measuring) return;
    const texts = [...root.current?.querySelectorAll('text') ?? []];
    const measure = (): void => {
      const widths = texts.map((el) => (typeof el.getComputedTextLength === 'function' ? el.getComputedTextLength() : 0));
      // A text drawn at no width (hidden, or where nothing lays text out) has no size worth reading either.
      const fontSizes = texts.map((el, i) => (widths[i]! > 0 ? parseFloat(getComputedStyle(el).fontSize) || 0 : 0));
      setMetrics((prev) => (same(prev.widths, widths) && same(prev.fontSizes, fontSizes) ? prev : { widths, fontSizes }));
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
  return metrics;
}

/** {@link useTextMetrics}' widths alone. */
export function useTextWidths(
  root: RefObject<SVGElement | null>,
  labels: readonly { id: string | number; text: string }[],
  measuring = true,
): readonly number[] {
  return useTextMetrics(root, labels, measuring).widths;
}

const same = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);
