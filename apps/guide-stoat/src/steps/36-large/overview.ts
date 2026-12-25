import { useEffect, useMemo } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, ZOOM_FLOOR, fitViewToBounds,
  type RectPose, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';

/** The overview's size in CSS pixels: a second canvas on the same scene, showing every page. */
export const OVERVIEW = { width: 240, height: 130 };

/** Fits the overview to the box around the pages, and again whenever that box changes. Ten large pages fit far below
 *  the 10% a canvas's zoom stops at, so the fit has no such floor, and the answer, the overview's `viewport`, lets the
 *  wheel, the keys, and a pinch out as far as the fit went. */
export function useOverviewFit(overview: SceneCanvasApi | null, run: RectPose): SceneCanvasViewport {
  const fit = useMemo(() => fitViewToBounds(run, OVERVIEW, HOME_VIEW, { minScale: ZOOM_FLOOR }) ?? HOME_VIEW, [run]);
  useEffect(() => overview?.setView(fit), [overview, fit]);
  return useMemo(() => {
    const limits = { min: Math.min(DEFAULT_MIN_ZOOM, fit.scale.x) };
    return { zoom: limits, touchZoom: limits };
  }, [fit]);
}
