import { useEffect, useMemo } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, fitViewToBounds, type RectPose, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';
import { ZOOM_FLOOR } from '@weasel-js/geom';

/** The overview's largest size in CSS pixels: a second canvas on the same scene, showing every page. Its box is this
 *  size where the sidebar has room, and narrower where a stacked sidebar leaves less. */
export const OVERVIEW = { width: 240, height: 130 };

/** Fits the overview, at `size` (its own, unless the room for it is less), to the box around the pages, again whenever
 *  either changes, and again each time the scene is handed another document, counted by `documents`, since a new
 *  document's pages may lie where the last one's did while the overview has been panned off them. A rename moves no
 *  page, and fits nothing. Ten large pages fit far below the 10% a canvas's zoom stops at, so the fit has no such
 *  floor, and the answer, the overview's `viewport`, lets the wheel, the keys, and a pinch out as far as the fit went. */
export function useOverviewFit(
  overview: SceneCanvasApi | null, run: RectPose, documents: number, size: { width: number; height: number } = OVERVIEW,
): SceneCanvasViewport {
  const { width, height } = size;
  const fit = useMemo(
    () => fitViewToBounds(run, { width, height }, HOME_VIEW, { minScale: ZOOM_FLOOR }) ?? HOME_VIEW,
    [run, width, height],
  );
  // `documents` is read only to say when to fit again.
  useEffect(() => overview?.setView(fit), [overview, fit, documents]);
  return useMemo(() => {
    const limits = { min: Math.min(DEFAULT_MIN_ZOOM, fit.scale.x) };
    return { zoom: limits, touchZoom: limits };
  }, [fit]);
}
