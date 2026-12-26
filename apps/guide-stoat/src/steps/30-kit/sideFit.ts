import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { useElementSize } from '@weasel-js/routing/react';
import type { useSideWidth } from './prefs';

/** The least canvas the panels leave beside them, in CSS pixels. */
const LEAST_STAGE = 160;
/** The seam's width, borders and all, until it has been measured: the kit's handle is 4 pixels and a border. */
const SEAM = 5;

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
  // What the sidebar's border and scrollbar add to the width of its panels, and the seam's own width, once measured:
  // as laid out, not assumed. The sidebar is watched, since its scrollbar can come, go, or change kind (an overlay
  // scrollbar switched to a classic one) with the body's width unchanged. A hidden seam, in the stacked layout,
  // measures 0 and keeps the width it last had, or the measure would unstack the panels that hid it.
  const [chrome, setChrome] = useState<number | null>(null);
  const [seamWidth, setSeamWidth] = useState(SEAM);
  useLayoutEffect(() => {
    const panels = body.current?.querySelector<HTMLElement>('.stoat-side');
    const seam = body.current?.querySelector<HTMLElement>('.stoat-seam');
    if (!panels || bodyWidth === 0) return;
    const measure = () => {
      setChrome(panels.offsetWidth - panels.clientWidth);
      if (seam && seam.offsetWidth > 0) setSeamWidth(seam.offsetWidth);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(measure);
    watch.observe(panels);
    return () => watch.disconnect();
  }, [bodyWidth]);
  const room = bodyWidth - LEAST_STAGE - seamWidth - (chrome ?? 0);
  // A body not measured yet, at 0, gives the full range.
  const max = bodyWidth === 0 ? side.max : Math.min(side.max, Math.max(side.min, room));
  return {
    body, stacked: bodyWidth > 0 && room < side.min, settled: chrome !== null,
    seam: { ...side, value: Math.min(side.value, max), max },
  };
}
