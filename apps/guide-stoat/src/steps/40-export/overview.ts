import { useEffect, useMemo, useState } from 'react';
import {
  DEFAULT_MIN_ZOOM, HOME_VIEW, fitViewToBounds, type SceneCanvasApi, type SceneCanvasViewport,
} from '@weasel-js/core';
import { ZOOM_FLOOR, type FramedRect as Bounds } from '@weasel-js/geom';
import { OVERVIEW } from '../31-themes/shell';

/** The overview's view: `run`, the box around every page, fitted whole, and fitted again when it changes. A long run
 *  fits at a scale under the kit's least zoom, so the overview's own zooming goes down to that scale too. Both
 *  `setOverview` and `viewport` go to the overview's canvas. */
export function useOverview(run: Bounds) {
  const [overview, setOverview] = useState<SceneCanvasApi | null>(null);
  const fitted = useMemo(() => fitViewToBounds(run, OVERVIEW, HOME_VIEW, { minScale: ZOOM_FLOOR }) ?? HOME_VIEW, [run]);
  useEffect(() => overview?.setView(fitted), [overview, fitted]);
  const viewport = useMemo<SceneCanvasViewport>(() => {
    const min = Math.min(DEFAULT_MIN_ZOOM, fitted.scale.x);
    return { zoom: { min }, touchZoom: { min } };
  }, [fitted]);
  return { overview, setOverview, viewport };
}
