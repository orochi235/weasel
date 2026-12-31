import { useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import type { RenderLayer } from 'core/layers/render';
import type { ViewPickGates } from '../picking/pickWalk';
import { createSceneLayerGate, sceneLayerRank, sceneLayerRanks, viewPaintedLayers, type ViewLayerPaint } from '../sceneView/sceneLayerPaint';

/** What a surface's own view answers of a scene layer: the pick walk's gates, and `ChromeState.layerRank`. */
export type ViewLayerGate = Required<Pick<ViewPickGates, 'layerIsPainted' | 'layerRanks'>> & {
  layerRank: (layerId: string) => number | undefined;
};

/**
 * Whether a surface's own view paints a scene layer, and in what order, judged against the stack
 * `surfaceLayers` returns, read at ask time, so a consumer slot anchored
 * between scene layers is weighed the way paint weighs it. Undefined when the
 * view hides and moves nothing, so a pick walk or a chrome pass skips the gate.
 */
export function useViewLayerGate(
  layerVisibility: ViewLayerPaint['layerVisibility'],
  layerOrder: ViewLayerPaint['layerOrder'],
  surfaceLayers: () => readonly RenderLayer<unknown>[],
): ViewLayerGate | undefined {
  const layerPaintRef = useLatest<ViewLayerPaint>({ layerVisibility, layerOrder });
  const surfaceLayersRef = useLatest(surfaceLayers);
  const gate = useMemo((): ViewLayerGate => {
    const sceneLayerGate = createSceneLayerGate();
    return {
      layerIsPainted: (layerId: string): boolean => sceneLayerGate(surfaceLayersRef.current(), layerPaintRef.current)(layerId),
      layerRanks: () => {
        const surface = surfaceLayersRef.current();
        return sceneLayerRanks(surface, viewPaintedLayers(surface, layerPaintRef.current));
      },
      layerRank: (layerId: string): number | undefined => {
        const surface = surfaceLayersRef.current();
        return sceneLayerRank(viewPaintedLayers(surface, layerPaintRef.current), layerId, surface);
      },
    };
  }, [surfaceLayersRef, layerPaintRef]);
  return layerVisibility !== undefined || layerOrder !== undefined ? gate : undefined;
}
