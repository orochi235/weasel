import { useMemo } from 'react';
import type { SelectionApi } from '@weasel-js/routing';
import type { ChromeCaps } from 'domains/chrome-caps/useChromeCaps';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { SurfaceViewInputs } from '../viewInputs';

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
  rotationBadge: SurfaceViewInputs['rotationBadge'];
  resizeHandles: SurfaceViewInputs['resizeHandles'];
  selectionChrome: SurfaceViewInputs['selectionChrome'];
}): SurfaceViewInputs {
  const { picking, scene, descriptor, chromeCaps, selection, rotationBadge, resizeHandles, selectionChrome } = args;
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
    selectionApi: selection,
    rotationBadge,
    resizeHandles,
    ...(selectionChrome ? { selectionChrome } : {}),
  }), [scene, adapter, descriptor, boundsOf, boundsOfPose, planeOfNode,
       pickEvery, pickBest, kindOfNode, doubleClickNames, drawnNow, chromeCaps, selection, rotationBadge, resizeHandles, selectionChrome]);
}
