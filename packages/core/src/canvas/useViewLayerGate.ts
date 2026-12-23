import { useCallback, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import type { RenderLayer } from 'core/layers/render';
import { createSceneLayerGate, sceneLayerRank, viewPaintedLayers, type ViewLayerPaint } from './sceneLayerPaint';

/** What a surface's own view answers of a scene layer. */
export interface ViewLayerGate {
  layerIsPainted: (layerId: string) => boolean;
  /** `ChromeState.layerRank`. */
  layerRank: (layerId: string) => number | undefined;
}

/**
 * Whether a surface's own view paints a scene layer, and where in its order, judged against the stack
 * `surfaceLayers` returns, read at ask time, so a consumer slot anchored
 * between scene layers is weighed the way paint weighs it. Empty when the view
 * hides and reorders nothing, so a pick walk or a chrome pass skips the gate.
 */
export function useViewLayerGate(
  layerVisibility: ViewLayerPaint['layerVisibility'],
  layerOrder: ViewLayerPaint['layerOrder'],
  surfaceLayers: () => readonly RenderLayer<unknown>[],
): Partial<ViewLayerGate> {
  const layerPaintRef = useLatest<ViewLayerPaint>({ layerVisibility, layerOrder });
  const surfaceLayersRef = useLatest(surfaceLayers);
  const [sceneLayerGate] = useState(createSceneLayerGate);
  const layerIsPainted = useCallback((layerId: string): boolean => (
    sceneLayerGate(surfaceLayersRef.current(), layerPaintRef.current)(layerId)
  ), [sceneLayerGate, surfaceLayersRef, layerPaintRef]);
  const layerRank = useCallback((layerId: string): number | undefined => (
    sceneLayerRank(viewPaintedLayers(surfaceLayersRef.current(), layerPaintRef.current), layerId)
  ), [surfaceLayersRef, layerPaintRef]);
  if (layerVisibility === undefined && layerOrder === undefined) return {};
  return { layerIsPainted, layerRank };
}
