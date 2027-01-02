import { useMemo, type RefObject } from 'react';
import type { SelectionApi } from '@weasel-js/routing';
import type { ChromeCaps } from 'domains/chrome-caps/useChromeCaps';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { SurfaceViewInputs } from '../subviews/viewInputs';
import type { Scene } from 'core/scene/types';
import type { SceneSlotLayers } from '../layers/layerSlots';
import { colorSamplingSettings } from '../deps/colorAt';
import { documentLayersOf } from './useSceneColorAt';
import type { CanvasProps } from '../surface/canvasProps';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { paintedDpr } from '../backend/canvasRenderer';

type Picking = Pick<SurfaceViewInputs, 'boundsOf' | 'planeOfNode' | 'pickEvery' | 'pickBest' | 'kindOfNode' | 'doubleClickNames' | 'drawnNow'>
  & { adapter: unknown; boundsOfPose: unknown };

/**
 * What a view needs to build its own overlay-aware state. `descriptor` is the same one handed
 * to `<Canvas>`, so the two cannot diverge.
 */
export function useSurfaceViewInputs(args: {
  picking: Picking;
  scene: NonNullable<SurfaceViewInputs['scene']>;
  descriptor: PoseDescriptor<unknown>;
  chromeCaps: ChromeCaps;
  selection: SelectionApi;
  policy?: SurfaceViewInputs['policy'];
  rotationBadge: SurfaceViewInputs['rotationBadge'];
  resizeHandles: SurfaceViewInputs['resizeHandles'];
  selectionChrome: SurfaceViewInputs['selectionChrome'];
  sampling: SurfaceViewInputs['sampling'];
}): SurfaceViewInputs {
  const { picking, scene, descriptor, chromeCaps, selection, rotationBadge, policy, resizeHandles, selectionChrome, sampling } = args;
  const { adapter, boundsOf, boundsOfPose, planeOfNode, pickEvery, pickBest, kindOfNode, doubleClickNames, drawnNow } = picking;
  return useMemo<SurfaceViewInputs>(() => ({
    scene,
    adapter: adapter as { getPose(id: string): unknown },
    geometry: descriptor,
    boundsOf,
    boundsOfPose: boundsOfPose as SurfaceViewInputs['boundsOfPose'],
    planeOfNode,
    pickEvery,
    pickBest,
    kindOfNode,
    doubleClickNames,
    ...(drawnNow ? { drawnNow } : {}),
    chromeCaps,
    ...(sampling ? { sampling } : {}),
    selectionApi: selection,
    rotationBadge,
    policy,
    resizeHandles,
    ...(selectionChrome ? { selectionChrome } : {}),
  }), [scene, adapter, descriptor, boundsOf, boundsOfPose, planeOfNode,
       pickEvery, pickBest, kindOfNode, doubleClickNames, drawnNow, chromeCaps, selection, rotationBadge, policy, resizeHandles, selectionChrome, sampling]);
}

export function useSceneViewSampling(
  slot: SceneSlotLayers | null | undefined,
  scene: Pick<Scene<unknown, string, unknown>, 'layers'>,
  apiRef: RefObject<CanvasExtensionApi | null>,
  { shaders, imageMinification, flattenTolerance, dpr, sampleLayers }: Pick<CanvasProps<unknown>, 'shaders' | 'imageMinification' | 'flattenTolerance' | 'dpr'> & Partial<Pick<NonNullable<SurfaceViewInputs['sampling']>, 'sampleLayers'>>,
): NonNullable<SurfaceViewInputs['sampling']> {
  return useMemo(() => ({
    ...colorSamplingSettings({ shaders, imageMinification, flattenTolerance }),
    dpr: () => paintedDpr(apiRef.current?.surface, dpr),
    sampleLayers,
    documentLayers: () => documentLayersOf(slot, scene, undefined),
  }), [slot, scene, apiRef, shaders, imageMinification, flattenTolerance, dpr, sampleLayers]);
}
