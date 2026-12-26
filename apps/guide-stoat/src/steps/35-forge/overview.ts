import { useEffect, useMemo } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, ZOOM_FLOOR, fitViewToBounds,
  type RectPose, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';
import { OVERVIEW } from '../31-themes/shell';

/** Fits the overview to `run`, the box around the pages, again whenever that box changes, and again whenever
 *  `fitKey` does: each document put in the scene's place starts with every page in view, though its run is the same
 *  size as the last. A run of a few pages fits below the 10% a canvas's zoom stops at, so the fit has no such floor,
 *  and the answer, the overview's `viewport`, lets its wheel, keys, and pinch out as far as the fit went. */
export function useOverviewFit(overview: SceneCanvasApi | null, run: RectPose, fitKey: unknown): SceneCanvasViewport {
  const fit = useMemo(() => fitViewToBounds(run, OVERVIEW, HOME_VIEW, { minScale: ZOOM_FLOOR }) ?? HOME_VIEW, [run]);
  useEffect(() => {
    overview?.setView(fit);
  }, [overview, fit, fitKey]);
  return useMemo(() => {
    const limits = { min: Math.min(DEFAULT_MIN_ZOOM, fit.scale.x) };
    return { zoom: limits, touchZoom: limits };
  }, [fit]);
}
