import { useLayoutEffect, useRef } from 'react';
import {
  adjacentPage, fitViewToPage, pageInView, type PlacedPage, type SceneCanvasApi, type View,
} from '@weasel-js/core';

type Size = { width: number; height: number };

/** A canvas's size in CSS pixels, which its stage in `Stoat.css` sets: the size its camera clamps the view against,
 *  which a resize observer brings a frame after layout, and its laid-out size until the camera has measured it. */
export function sizeOf(canvas: SceneCanvasApi): Size {
  const { width, height } = canvas.getSurfaceRect();
  if (width > 0 && height > 0) return { width, height };
  return { width: canvas.element?.clientWidth ?? 0, height: canvas.element?.clientHeight ?? 0 };
}

/** The page a view shows most of, or the first page when it shows none. `null` in a document with no pages. */
export function shownPage(pages: readonly PlacedPage[], view: View, canvas: Size): PlacedPage | null {
  return pageInView(pages, view, canvas) ?? adjacentPage(pages, null, 1);
}

/** The view that shows `page` whole in a canvas of this size, or `view` itself when there is no page to show or the
 *  canvas has not been laid out. */
export function viewForPage(page: PlacedPage | null, canvas: Size, view: View): View {
  if (!page || canvas.width === 0 || canvas.height === 0) return view;
  return fitViewToPage(page, canvas, view) ?? view;
}

/** Opens the canvas on the first page, whole. The canvas fills its stage, so its size is known only once it is laid
 *  out. A later resize keeps the view, and so does a new handle on the same canvas. */
export function useOpeningFit(canvas: SceneCanvasApi | null, pages: readonly PlacedPage[]): void {
  const fitted = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!canvas?.element || canvas.element === fitted.current) return;
    fitted.current = canvas.element;
    canvas.setView((view) => viewForPage(adjacentPage(pages, null, 1), sizeOf(canvas), view));
  }, [canvas, pages]);
}
