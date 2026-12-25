import { useLayoutEffect, useRef } from 'react';
import { adjacentPage, type PlacedPage, type SceneCanvasApi } from '@weasel-js/core';
import { viewForPage } from '../25-followers/pages';

type Size = { width: number; height: number };

/** A canvas's size in CSS pixels, which its stage in `Stoat.css` sets: the size its camera clamps the view against,
 *  which a resize observer brings a frame after layout, and its laid-out size until the camera has measured it. */
export function sizeOf(canvas: SceneCanvasApi): Size {
  const { width, height } = canvas.getSurfaceRect();
  if (width > 0 && height > 0) return { width, height };
  return { width: canvas.element?.clientWidth ?? 0, height: canvas.element?.clientHeight ?? 0 };
}

/** Opens the canvas on the first page, whole, once the layout around it has `settled`. The size is the one it is laid
 *  out at, which its camera hears of a frame later. A later resize keeps the view, and so does a new handle on the
 *  same canvas. */
export function useOpeningFit(canvas: SceneCanvasApi | null, pages: readonly PlacedPage[], settled: boolean): void {
  const fitted = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const element = canvas?.element;
    if (!settled || !element || element === fitted.current) return;
    fitted.current = element;
    const size = { width: element.clientWidth, height: element.clientHeight };
    // A canvas laid out at no size, as under jsdom, keeps the view it has: a fit to nothing would be degenerate.
    if (size.width === 0 || size.height === 0) return;
    canvas.setView((view) => viewForPage(adjacentPage(pages, null, 1), size, view));
  }, [canvas, pages, settled]);
}
