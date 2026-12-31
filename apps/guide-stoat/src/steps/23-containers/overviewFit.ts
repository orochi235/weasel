import { useEffect, useMemo } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, fitViewToBounds, type RectPose, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';
import { ZOOM_FLOOR } from '@weasel-js/geom';

/** Fits an overview canvas of `size` CSS pixels to the box around the pages, and again whenever that box or the size
 *  changes. A long page run fits far below the 10% a canvas's zoom stops at, so the fit has no such floor, and the
 *  answer, the overview's `viewport`, lets the wheel, the keys, and a pinch out as far as the fit went. */
export function useOverviewFit(
  overview: SceneCanvasApi | null, run: RectPose, size: { width: number; height: number },
): SceneCanvasViewport {
  const { width, height } = size;
  const fit = useMemo(
    () => fitViewToBounds(run, { width, height }, HOME_VIEW, { minScale: ZOOM_FLOOR }) ?? HOME_VIEW,
    [run, width, height],
  );
  useEffect(() => overview?.setView(fit), [overview, fit]);
  return useMemo(() => {
    const limits = { min: Math.min(DEFAULT_MIN_ZOOM, fit.scale.x) };
    return { zoom: limits, touchZoom: limits };
  }, [fit]);
}
