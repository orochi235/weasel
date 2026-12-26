import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useElementSize } from '@weasel-js/routing/react';
import { SIDE } from '../22-editing/prefs';

/** The least canvas the panels leave beside them, in CSS pixels. */
const LEAST_STAGE = 160;
/** The seam's width in CSS pixels, its border included: the body hands it to Stoat.css as `--stoat-seam`, so the
 *  width budgeted here and the width laid out are one number. */
export const SEAM = 5;

/** How the panels fit the body they share with the canvas. */
export interface SideFit {
  /** The body, for the element holding the canvas, the seam, and the panels. */
  body: RefObject<HTMLDivElement | null>;
  /** The panels' width inside the sidebar's border and scrollbar: the preferred width, held to `min` and `max`. */
  width: number;
  /** The sidebar's own width, for the stylesheet: `width` and the sidebar's border and scrollbar, once measured. */
  outer: number;
  /** The seam's bounds: no narrower than what the panels hold, and no wider than leaves the least canvas. */
  min: number;
  max: number;
  /** The body is too narrow for both, so the panels go under the canvas. */
  stacked: boolean;
  /** The body has been measured and the panels fitted into it, so the canvas has the size it opens at. */
  settled: boolean;
}

/** Fits panels that hold something `content` wide into the measured body, as close to the `preferred` width as it
 *  allows. The preferred width, like the seam's, is the room inside the sidebar's border and scrollbar, which this
 *  adds only to the sidebar's own width and to the room it takes. The preference itself is never rewritten, so a
 *  wider frame gives it back. */
export function useSideFit(preferred: number, content: number): SideFit {
  const body = useRef<HTMLDivElement>(null);
  const bodyWidth = useElementSize(body).width;
  // The sidebar, as the body holds it. A classic scrollbar taking a gutter narrows its content box with the body's
  // width unchanged, so it is measured too.
  const side = useMemo<RefObject<HTMLElement | null>>(
    () => ({ get current() { return body.current?.querySelector<HTMLElement>('.stoat-side') ?? null; } }), [],
  );
  const sideWidth = useElementSize(side).width;
  // What the sidebar's border and scrollbar add to the width of its panels, once measured.
  const [chrome, setChrome] = useState<number | null>(null);
  useLayoutEffect(() => {
    const panels = body.current?.querySelector<HTMLElement>('.stoat-side');
    if (panels && bodyWidth > 0) setChrome(panels.offsetWidth - panels.clientWidth);
  }, [bodyWidth, sideWidth]);
  const min = Math.max(SIDE.min, content);
  // The chrome is the sidebar's, outside the panels' width, so it comes out of the room the frame leaves them.
  const room = bodyWidth - LEAST_STAGE - SEAM - (chrome ?? 0);
  // A body not measured yet, at 0, gives the full range.
  const max = bodyWidth === 0 ? SIDE.max : Math.min(SIDE.max, Math.max(min, room));
  const width = Math.min(Math.max(preferred, min), max);
  return {
    body, width, outer: width + (chrome ?? 0), min, max, stacked: bodyWidth > 0 && room < min,
    settled: chrome !== null,
  };
}
