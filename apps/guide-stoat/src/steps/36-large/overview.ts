import { useEffect, useMemo } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, ZOOM_FLOOR, fitViewToBounds,
  type RectPose, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';

/** The overview's largest size in CSS pixels: a second canvas on the same scene, showing every page. Its box is this
 *  size where the sidebar has room, and narrower where a stacked sidebar leaves less. */
export const OVERVIEW = { width: 240, height: 130 };

/** Fits the overview, drawn at `size`, to the box around the pages, and again whenever either changes; a size of 0,
 *  a box not laid out yet, fits nothing. Ten large pages fit far below the 10% a canvas's zoom stops at, so the fit
 *  has no such floor, and the answer, the overview's `viewport`, lets the wheel, the keys, and a pinch out as far as
 *  the fit went. */
export function useOverviewFit(
  overview: SceneCanvasApi | null, run: RectPose, size: { width: number; height: number },
): SceneCanvasViewport {
  const { width, height } = size;
  const fit = useMemo(() => (
    width > 0 && height > 0
      ? fitViewToBounds(run, { width, height }, HOME_VIEW, { minScale: ZOOM_FLOOR }) ?? HOME_VIEW
      : null
  ), [run, width, height]);
  useEffect(() => {
    if (fit) overview?.setView(fit);
  }, [overview, fit]);
  return useMemo(() => {
    const limits = { min: Math.min(DEFAULT_MIN_ZOOM, fit?.scale.x ?? DEFAULT_MIN_ZOOM) };
    return { zoom: limits, touchZoom: limits };
  }, [fit]);
}
