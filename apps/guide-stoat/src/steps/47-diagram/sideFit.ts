import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { contentBoxOf } from '@weasel-js/routing';
import { useElementSize, type ElementSize } from '@weasel-js/routing/react';
import { SIDE, useSideWidth, type StoatPrefs } from '../46-chart/prefs';

/** The least canvas the panels leave beside them, and the seam's own width, in CSS pixels. */
const LEAST_STAGE = 160;
const SEAM = 4;
/** What is measured in place of the stage until the panels are fitted: nothing, which is 0 by 0. */
const NOT_YET: RefObject<HTMLElement | null> = { current: null };

/** How the canvas and the panels fit the body they share. */
export interface SideFit {
  /** The body, for the element holding the canvas, the seam, and the panels. */
  body: RefObject<HTMLDivElement | null>;
  /** The stage, for the element the canvas fills. */
  stage: RefObject<HTMLDivElement | null>;
  /** The canvas's size in CSS pixels, 0 by 0 until the panels are fitted, so a view fitted to it is never fitted to
   *  the room it had before. */
  canvasSize: ElementSize;
  /** The canvas's size read from layout now, for a command that fits the view: `canvasSize` reaches Stoat a task
   *  after a resize, so a command run in between would fit the canvas as it was. It is `canvasSize` where layout
   *  reads nothing (the panels not fitted yet, or no layout at all). */
  measureCanvas: () => { width: number; height: number };
  /** The body is too narrow for the least canvas beside the narrowest panels, so the panels go under the canvas. */
  stacked: boolean;
  /** What the kit's `ResizeHandle` takes: the preferred width, held to what the body has room for. */
  seam: ReturnType<typeof useSideWidth>;
}

/** Fits the panels into the measured body, as close to their preferred width as it allows, and measures the canvas
 *  that leaves. Only what is shown follows the body: the preference is kept, so a wider frame gives it back. */
export function useSideFit(prefs: StoatPrefs): SideFit {
  const side = useSideWidth(prefs);
  const body = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const bodyWidth = useElementSize(body).width;
  // What the sidebar's border and scrollbar add to the width of its panels, once measured.
  const [chrome, setChrome] = useState<number | null>(null);
  useLayoutEffect(() => {
    const panels = body.current?.querySelector<HTMLElement>('.stoat-side');
    if (panels && bodyWidth > 0) setChrome(panels.offsetWidth - panels.clientWidth);
  }, [bodyWidth]);
  const canvasSize = useElementSize(chrome === null ? NOT_YET : stage);
  const room = bodyWidth - LEAST_STAGE - SEAM - (chrome ?? 0);
  // A body not measured yet, at 0, gives the full range.
  const max = bodyWidth === 0 ? SIDE.max : Math.min(SIDE.max, Math.max(SIDE.min, room));
  const measureCanvas = () => {
    const box = chrome === null || stage.current === null ? null : contentBoxOf(stage.current);
    return box !== null && box.width > 0 && box.height > 0 ? { width: box.width, height: box.height } : canvasSize;
  };
  return {
    body, stage, canvasSize, measureCanvas, stacked: bodyWidth > 0 && room < SIDE.min,
    seam: { ...side, value: Math.min(side.value, max), max },
  };
}
