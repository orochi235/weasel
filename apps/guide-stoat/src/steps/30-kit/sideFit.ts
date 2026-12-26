import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useElementSize } from '@weasel-js/routing/react';
import type { useSideWidth } from './prefs';

/** The least canvas the panels leave beside them, and the seam's own width, in CSS pixels. */
const LEAST_STAGE = 160;
const SEAM = 4;

/** The sidebar's width as a step's own preferences give it, `useSideWidth`'s answer: what Chapter 31, whose store is
 *  of another schema, hands in too. */
export type SideWidth = ReturnType<typeof useSideWidth>;

/** How the panels fit the body they share with the canvas. */
export interface SideFit {
  /** The body, for the element holding the canvas, the seam, and the panels. */
  body: RefObject<HTMLDivElement | null>;
  /** The body is too narrow for the least canvas beside the narrowest panels, so the panels go under the canvas. */
  stacked: boolean;
  /** The body has been measured and the panels fitted into it, so the canvas has the size it opens at. */
  settled: boolean;
  /** What the kit's `ResizeHandle` takes: the preferred width, held to what the body has room for. */
  seam: SideWidth;
}

/** Fits the panels into the measured body, as close to their preferred width, `side`, as it allows. Only what is shown
 *  follows the body: the preference is kept, so a wider frame gives it back. */
export function useSideFit(side: SideWidth): SideFit {
  const body = useRef<HTMLDivElement>(null);
  const bodyWidth = useElementSize(body).width;
  // What the sidebar's border and scrollbar add to the width of its panels, once measured.
  const [chrome, setChrome] = useState<number | null>(null);
  useLayoutEffect(() => {
    const panels = body.current?.querySelector<HTMLElement>('.stoat-side');
    if (panels && bodyWidth > 0) setChrome(panels.offsetWidth - panels.clientWidth);
  }, [bodyWidth]);
  const room = bodyWidth - LEAST_STAGE - SEAM - (chrome ?? 0);
  // A body not measured yet, at 0, gives the full range.
  const max = bodyWidth === 0 ? side.max : Math.min(side.max, Math.max(side.min, room));
  return {
    body, stacked: bodyWidth > 0 && room < side.min, settled: chrome !== null,
    seam: { ...side, value: Math.min(side.value, max), max },
  };
}
