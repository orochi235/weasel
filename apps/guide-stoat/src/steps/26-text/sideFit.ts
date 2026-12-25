import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useElementSize } from '@weasel-js/routing/react';
import type { useSideWidth } from '../22-editing/prefs';

/** The least canvas the panels leave beside them, and the seam's own width, in CSS pixels. */
const LEAST_STAGE = 160;
const SEAM = 4;

type Seam = ReturnType<typeof useSideWidth>;

/** How the panels fit the body they share with the canvas. */
export interface SideFit {
  /** The body, for the element holding the canvas, the seam, and the panels. */
  body: RefObject<HTMLDivElement | null>;
  /** The body is too narrow for the least canvas beside the narrowest panels, so the panels go under the canvas. */
  stacked: boolean;
  /** The body has been measured and the panels fitted into it, so the canvas has the size it opens at. */
  settled: boolean;
  /** What the kit's `ResizeHandle` takes: the preferred width, held between what the panels hold and what the body
   *  has room for. */
  seam: Seam;
}

/** Fits panels that hold something `content` wide into the measured body, as close to the preferred width `side`
 *  gives as it allows. Only what is shown follows the body: the preference is kept, so a wider frame gives it back. */
export function useSideFit(side: Seam, content: number): SideFit {
  const body = useRef<HTMLDivElement>(null);
  const bodyWidth = useElementSize(body).width;
  // What the sidebar's border and scrollbar take from its width, once measured.
  const [chrome, setChrome] = useState<number | null>(null);
  useLayoutEffect(() => {
    const panels = body.current?.querySelector<HTMLElement>('.stoat-side');
    if (panels && bodyWidth > 0) setChrome(panels.offsetWidth - panels.clientWidth);
  }, [bodyWidth]);
  const min = Math.max(side.min, content + (chrome ?? 0));
  const room = bodyWidth - LEAST_STAGE - SEAM;
  // A body not measured yet, at 0, gives the full range.
  const max = bodyWidth === 0 ? side.max : Math.min(side.max, Math.max(min, room));
  return {
    body, stacked: bodyWidth > 0 && room < min, settled: chrome !== null,
    seam: { ...side, value: Math.min(Math.max(side.value, min), max), min, max },
  };
}
