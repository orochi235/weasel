import type { RenderLayer } from 'core/layers/render';
import { createBackgroundFillLayer } from 'core/layers/backgroundFill';
import type { View } from 'core/viewport/view';
import type { ViewRect } from '../subviews/canvasViewProps';
import { resolveDpr } from '../backend/canvasRenderer';
import { useColorAt } from '../deps/colorAt';
import type { SurfaceViewInputs } from '../subviews/viewInputs';
import type { ViewRegistry } from '../subviews/viewRegistry';

export function useViewColorAt(
  sampling: SurfaceViewInputs['sampling'],
  { registry, id, background, drawnLayers, camera, rectNow, helpersRef }: {
    registry: ViewRegistry | null;
    id: string;
    background: string | undefined;
    drawnLayers: () => readonly RenderLayer<unknown>[];
    camera: () => View;
    rectNow: () => ViewRect;
    helpersRef: { readonly current: object };
  },
) {
  const colorAt = useColorAt({
    ...sampling,
    view: camera,
    layers: () => {
      const document = new Set(sampling?.documentLayers().map((layer) => layer.id));
      const layers = sampling?.sampleLayers ?? drawnLayers().filter((layer) => document.has(layer.id));
      return background ? [createBackgroundFillLayer({ kind: 'solid', color: background }), ...layers] : layers;
    },
    dims: () => {
      const surface = registry?.surface();
      if (!surface) return null;
      const { width, height } = rectNow();
      return { width, height, dpr: resolveDpr(sampling?.dpr) };
    },
    data: () => ({ ...(registry?.surface()?.layerData?.() as object), ...helpersRef.current, viewId: id }),
  });
  return sampling ? colorAt : undefined;
}
