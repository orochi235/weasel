import { useEffect, useMemo } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, fitViewToBounds, type RectPose, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';
import { ZOOM_FLOOR } from '@weasel-js/geom';
import { OVERVIEW } from '../31-themes/shell';

/** Fits the overview, at `size` (its own, unless the room for it is less), to `run`, the box around the pages, again
 *  whenever either changes, and again whenever `fitKey` does: each document put in the scene's place starts with every
 *  page in view, though its run is the same size as the last. A run of a few pages fits below the 10% a canvas's zoom stops at, so the fit has no such floor,
 *  and the answer, the overview's `viewport`, lets its wheel, keys, and pinch out as far as the fit went. */
export function useOverviewFit(
  overview: SceneCanvasApi | null, run: RectPose, fitKey: unknown, size: { width: number; height: number } = OVERVIEW,
): SceneCanvasViewport {
  const { width, height } = size;
  const fit = useMemo(
    () => fitViewToBounds(run, { width, height }, HOME_VIEW, { minScale: ZOOM_FLOOR }) ?? HOME_VIEW,
    [run, width, height],
  );
  useEffect(() => {
    overview?.setView(fit);
  }, [overview, fit, fitKey]);
  return useMemo(() => {
    const limits = { min: Math.min(DEFAULT_MIN_ZOOM, fit.scale.x) };
    return { zoom: limits, touchZoom: limits };
  }, [fit]);
}
