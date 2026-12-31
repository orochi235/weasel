import { useEffect, useMemo } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, fitViewToBounds, type RectPose, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';
import { ZOOM_FLOOR } from '@weasel-js/geom';
import { OVERVIEW } from './shell';

/** Fits the overview to the box around the pages, and again whenever that box changes. A run of pages wider than the
 *  overview holds at the 10% a canvas's zoom stops at fits further out, so the fit has no such floor, and the answer,
 *  the overview's `viewport`, lets the wheel, the keys, and a pinch out as far as the fit went. */
export function useOverviewFit(overview: SceneCanvasApi | null, run: RectPose): SceneCanvasViewport {
  const fit = useMemo(() => fitViewToBounds(run, OVERVIEW, HOME_VIEW, { minScale: ZOOM_FLOOR }) ?? HOME_VIEW, [run]);
  useEffect(() => overview?.setView(fit), [overview, fit]);
  return useMemo(() => {
    const limits = { min: Math.min(DEFAULT_MIN_ZOOM, fit.scale.x) };
    return { zoom: limits, touchZoom: limits };
  }, [fit]);
}
