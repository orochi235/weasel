import { useEffect, useMemo } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, ZOOM_FLOOR, fitViewToBounds,
  type RectPose, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';

/**
 * Fits an overview `size` CSS pixels big to the box around the pages, and again whenever that box changes. Four pages
 * side by side already fit below the 10% a canvas's zoom stops at, so the fit has no such floor; the answer, the
 * overview's `viewport`, lets the wheel, the keys, and a pinch out as far as the fit went, so neither jumps back to
 * 10%.
 */
export function useOverviewFit(
  overview: SceneCanvasApi | null, run: RectPose, size: { width: number; height: number },
): SceneCanvasViewport {
  const { width, height } = size;
  // The scale the run fits at, from home: the least the viewport's limits must reach down to.
  const scale = useMemo(
    () => fitViewToBounds(run, { width, height }, HOME_VIEW, { minScale: ZOOM_FLOOR })?.scale.x ?? HOME_VIEW.scale.x,
    [run, width, height],
  );
  useEffect(() => {
    overview?.setView((view) => fitViewToBounds(run, { width, height }, view, { minScale: ZOOM_FLOOR }) ?? view);
  }, [overview, run, width, height]);
  return useMemo(() => {
    const limits = { min: Math.min(DEFAULT_MIN_ZOOM, scale) };
    return { zoom: limits, touchZoom: limits };
  }, [scale]);
}
