/** The `colorAt` dep `<SceneCanvas>` sources: its `sampleLayers`, or its scene's own layers. */
import type { RefObject } from 'react';
import type { FlattenTolerance, ImageMinification, ShaderProgramHandle } from '@weasel-js/renderer';
import { paintedLayers, type LayerGroup, type RenderLayer } from 'core/layers/render';
import { annotationLayerIds } from 'core/scene/layers/annotation';
import type { Scene } from 'core/scene/types';
import type { View } from 'core/viewport/view';
import { paintedDpr } from '../backend/canvasRenderer';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { colorSamplingSettings, useColorAtDepSource } from '../deps/colorAt';
import type { SceneSlotLayers } from '../layers/layerSlots';
import { sceneLayerKey } from '../sceneView/sceneLayerPaint';

/** The scene slot's layers the canvas shows as the document, in the order it paints them:
 *  as `layerVisibility` and `layerOrder` leave them, less the annotation layers. */
export function documentLayersOf(
  slot: SceneSlotLayers | null | undefined,
  scene: Pick<Scene<unknown, string, unknown>, 'layers'>,
  layerVisibility: Record<string, boolean> | undefined,
  layerOrder?: readonly string[],
): RenderLayer<unknown>[] {
  const annotations = new Set([...annotationLayerIds(scene.layers)].map(sceneLayerKey));
  const document = (slot?.layers ?? []).filter(({ key }) => !annotations.has(key)).map(({ layer }) => layer);
  return paintedLayers(document, layerVisibility ?? {}, layerOrder);
}

export function useSceneColorAt(args: {
  sampleLayers: readonly RenderLayer<unknown>[] | undefined;
  sceneSlot: SceneSlotLayers | null | undefined;
  scene: Scene<unknown, string, unknown>;
  layerVisibility: Record<string, boolean> | undefined;
  layerOrder: readonly string[] | undefined;
  viewRef: RefObject<View>;
  apiRef: RefObject<CanvasExtensionApi | null>;
  dpr: number | undefined;
  shaders?: readonly ShaderProgramHandle[] | undefined;
  flattenTolerance?: FlattenTolerance | undefined;
  imageMinification?: ImageMinification | undefined;
  layerGroups?: readonly LayerGroup[] | undefined;
}): void {
  const { sampleLayers, sceneSlot, scene, layerVisibility, layerOrder, viewRef, apiRef, dpr, shaders, flattenTolerance, imageMinification, layerGroups } = args;
  useColorAtDepSource({
    ...colorSamplingSettings({ shaders, flattenTolerance, imageMinification }),
    layerGroups,
    layers: () => sampleLayers ?? documentLayersOf(sceneSlot, scene, layerVisibility, layerOrder),
    // Layers the caller names are the page's to draw; the scene's own are the worker's, where one paints them.
    painter: () => (sampleLayers ? null : apiRef.current?.worker ?? null),
    view: () => viewRef.current,
    dims: () => {
      const api = apiRef.current;
      if (!api?.element) return null;
      const { width, height } = api.getSurfaceRect();
      return { width, height, dpr: paintedDpr(api.surface, dpr) };
    },
  });
}
