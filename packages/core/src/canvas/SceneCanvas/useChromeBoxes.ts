/** The boxes a canvas's chrome, content bounds and dispatcher read its nodes by: as drawn, or a `geometry.boundsOf`'s. */
import { useMemo, type RefObject } from 'react';
import { createLayerPlaneLookup } from 'canvas/picking/pickWalk';
import { drawnBoundsOf, ownDrawnBoundsOf, type ReaderOptions, type DrawnBoundsScene, type PaintsOwn } from 'canvas/bounds/drawnBounds';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { asNodeId, type Scene } from 'core/scene/types';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import { rectFromPlane, type PlaneMap } from 'core/viewport/parallax';
import { drawnBoundsScene } from '../nodeDraw/derivedPath';
import type { SceneCanvasAdapter } from '../sceneAdapter/sceneAdapter';
import type { SceneCanvasGeometry } from './geometryProps';
import { cameraOf } from './usePointPick';
import type { PickView, ScenePickers } from './useScenePickers';

/** How the chrome boxes a node, in world. */
function chromeBoxOptions<TData, TLayer extends string, TPose>(
  adapter: SceneCanvasAdapter<TData, TLayer, TPose>,
  descriptor: PoseDescriptor<TPose>,
  includeStroke: boolean,
  scale: { x: number; y: number } | undefined,
  planeOf: ReaderOptions['planeOf'],
): ReaderOptions {
  return {
    descriptor: descriptor as PoseDescriptor<unknown>,
    worldPoseOf: (m) => adapter.getWorldPose(m),
    includeStroke,
    planeOf,
    ...(scale ? { scale } : {}),
  };
}

export function useChromeBoxes<TData, TLayer extends string, TPose>({ scene, adapter, descriptor: d, geometry, getViewRef }: {
  scene: Scene<TData, TLayer, TPose>;
  adapter: SceneCanvasAdapter<TData, TLayer, TPose>;
  descriptor: PoseDescriptor<TPose>;
  geometry: Pick<SceneCanvasGeometry, 'boundsOf' | 'boundsIncludeStroke'> | undefined;
  /** The surface's camera, in a ref: a caller's inline `getView` would otherwise rebuild the boxes, and everything keyed
   *  on them, every render. */
  getViewRef: RefObject<(() => PickView | null | undefined) | undefined>;
}): Pick<ScenePickers<TPose>, 'planeOfNode' | 'boundsOf' | 'boundsOfPose' | 'ownBoundsOf'> {
  const boundsOfProp = geometry?.boundsOf;
  const includeStroke = geometry?.boundsIncludeStroke ?? true;
  const wiredPlaneOfNode = useMemo(() => {
    return (id: string, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null): PlaneMap | null => {
      const n = scene.get(asNodeId(id));
      const camera = cameraOf(view ?? getViewRef.current?.() ?? null);
      if (!n || !camera) return null;
      return createLayerPlaneLookup(scene.layers, camera)?.(n.layer) ?? null;
    };
  }, [scene, getViewRef]);

  /** `measure`'s box of `id`, where it is on screen. */
  const boxed = useMemo(() => (
    id: string, view: Pick<PickView, 'scale' | 'x' | 'y'> | null | undefined, measure: (nodes: DrawnBoundsScene, opts: ReaderOptions) => Bounds | null,
  ): Bounds | null => {
    const node = scene.get(asNodeId(id));
    if (!node) return null;
    const camera = cameraOf(view ?? getViewRef.current?.() ?? null);
    const planes = camera ? createLayerPlaneLookup(scene.layers, camera) : null;
    const plane = planes?.(node.layer);
    const own = measure(drawnBoundsScene(scene), chromeBoxOptions(adapter, d, includeStroke, camera?.scale, planes));
    // A box that is not finite is on no part of the screen, as a 3D solid behind the camera is.
    if (own === null || ![own.x, own.y, own.width, own.height].every(Number.isFinite)) return null;
    // A plane node is drawn where its plane puts it, and the chrome has to
    // follow it there.
    return plane ? rectFromPlane(plane, own) : own;
  }, [scene, adapter, d, includeStroke, getViewRef]);

  const wiredBoundsOfPose = useMemo(() => (
    (id: string, pose: TPose, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null): Bounds | null =>
      boxed(id, view, (nodes, opts) => drawnBoundsOf(nodes, asNodeId(id), pose, opts))
  ), [boxed]);

  const ownBoundsOf = useMemo(() => (boundsOfProp ? undefined : (
    (id: string, clips: boolean, paints: PaintsOwn | undefined): Bounds | null =>
      boxed(id, null, (nodes, opts) => ownDrawnBoundsOf(nodes, asNodeId(id), adapter.getWorldPose(id), clips, opts, paints))
  )), [boxed, adapter, boundsOfProp]);

  const wiredBoundsOf = useMemo(() => {
    return (id: string, view?: Pick<PickView, 'scale' | 'x' | 'y'> | null): Bounds | null => {
      if (boundsOfProp) {
        const own = boundsOfProp(id);
        const plane = own && wiredPlaneOfNode(id, view);
        return plane ? rectFromPlane(plane, own) : own;
      }
      if (!scene.get(asNodeId(id))) return null;
      // World, not local: a framed child is drawn in its parent's frame, and
      // the chrome has to land on the ink.
      return wiredBoundsOfPose(id, adapter.getWorldPose(id), view);
    };
  }, [scene, adapter, boundsOfProp, wiredBoundsOfPose, wiredPlaneOfNode]);

  return { planeOfNode: wiredPlaneOfNode, boundsOf: wiredBoundsOf, boundsOfPose: wiredBoundsOfPose, ownBoundsOf };
}
