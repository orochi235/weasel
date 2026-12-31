import { useRef } from 'react';
import {
  createCanvasCamera, fitViewToPage, pageShown, stepPresentation, type CanvasSize, type PlacedPage,
  type SceneCanvasApi,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';

/** Whether two views are the same camera to within half a screen pixel. */
function fitted(a: View, b: View): boolean {
  const px = 0.5 / Math.max(Math.abs(a.scale.x), Math.abs(a.scale.y));
  return Math.abs(a.x - b.x) < px && Math.abs(a.y - b.y) < px
    && Math.abs(a.scale.x / b.scale.x - 1) < 1e-3 && Math.abs(a.scale.y / b.scale.y - 1) < 1e-3;
}

/**
 * Refits the page in view when the stage resizes, if the view was that page's fit at the old size (or is gliding
 * to it); a view the reader panned or zoomed is left where it is.
 */
export function useRefitOnResize(pages: readonly PlacedPage[], opened: CanvasSize) {
  const api = useRef<SceneCanvasApi>(null);
  // The size the view was last fitted at.
  const size = useRef(opened);
  const onResize = (next: CanvasSize) => {
    // Nothing fits a collapsed stage, so the size last fitted at stays the one to compare with.
    if (!(next.width > 0 && next.height > 0)) return;
    const was = size.current;
    size.current = next;
    if (!api.current || (was.width === next.width && was.height === next.height)) return;
    const camera = createCanvasCamera(api.current);
    const page = pageShown(pages, camera);
    const view = camera.target?.() ?? camera.get();
    const fit = page && fitViewToPage(page, was, view);
    if (page && fit && fitted(fit, view)) stepPresentation(camera, pages, { to: page.id }, { animate: false });
  };
  return { api, onResize };
}
