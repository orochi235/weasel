import { faceGeneration } from '@weasel-js/font';
import { textEngineGeneration } from '@weasel-js/text';
import { useCallback, useEffect, useRef } from 'react';
import { unionAabb } from 'core/geometry/unionBounds';
import { hiddenLayerIds } from 'core/scene/nodeState/nodeGates';
import type { Node, Scene } from 'core/scene/types';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { View } from 'core/viewport/view';
import { contentLabelBounds } from '../bounds/contentLabelBounds';
import { sceneContentBounds } from '../bounds/contentBounds';
import { defaultDrawOne } from '../nodeDraw/defaultDrawOne';
import type { PaintsOwn } from '../bounds/drawnBounds';
import { isCustomEntry, type LayersMap } from '../layers/layerSlots';
import { createLayerPlaneLookup } from '../picking/scenePickSource';
import type { GestureSource } from '../frame/gestureBounds';
import { gestureBoundsOf, useInFlightBounds } from '../frame/useInFlightBounds';
import { adapterWorldPoseOf, type ViewPoseAdapter } from '../viewWiring/useViewHelpers';

/**
 * The world rect a scene's content covers: every root it draws, boxed as the
 * picker boxes it, every copy a group draws, less what a container's clip cuts away (`sceneContentBounds`), and
 * whatever an in-flight gesture proposes, such as a node being dragged, where
 * it is shown, or a shape drawn before it exists. `null`
 * when nothing is drawn. Read live: the scene's part is kept until its version,
 * its pose overrides, its scroll, its bounds source, its adapter or the camera moves, none of
 * which the version alone covers, and the gesture's part is read fresh.
 */
export function useContentBounds<TPose>(args: {
  scene: Scene<unknown, string, TPose>;
  /** A node's world box as committed. */
  boundsOf: (id: string) => Bounds | null;
  /** A node's world box apart from what it holds: `ScenePickers.ownBoundsOf`. Absent, a container's box counts whole. */
  ownBoundsOf?: ((id: string, clips: boolean, paints: PaintsOwn | undefined) => Bounds | null) | undefined;
  /** See {@link paintsOwnIn}. */
  paintsOwn?: PaintsOwn | undefined;
  /** A node's world box at `pose`. */
  boundsOfPose: (id: string, pose: TPose) => Bounds | null;
  adapter: ViewPoseAdapter<TPose>;
  gestureSource: GestureSource | undefined;
  previewPoseExtra: ((id: string) => unknown) | undefined;
  /** The camera `boundsOf` boxes under: a stroke can take its scale, and a parallax layer its plane. */
  getView?: () => View | null;
  layerIsPainted?: ((id: string) => boolean) | undefined;
}): () => Bounds | null {
  const { scene, boundsOf, ownBoundsOf, paintsOwn, adapter, gestureSource, getView, layerIsPainted } = args;
  const committedPoseOf = useCallback((id: string): TPose | null => {
    try {
      return adapterWorldPoseOf(adapter, id);
    } catch {
      return null;
    }
  }, [adapter]);
  const worldOfStored = adapter.worldOfStored
    ? (id: string, stored: TPose, parent?: string | null) => adapter.worldOfStored!(id, stored, parent)
    : undefined;
  const { previewBoundsOf, addedBounds } = useInFlightBounds({
    gestureSource, previewPoseExtra: args.previewPoseExtra, boxOf: args.boundsOfPose, committedPoseOf, worldOfStored,
    composer: adapter,
  });

  const committed = useRef<{ scene: unknown; boundsOf: unknown; ownBoundsOf: unknown; paintsOwn: unknown; poseOf: unknown; version: number; typography: string; camera: string; layers: string; bounds: Bounds | null } | null>(null);
  useEffect(() => {
    const stale = () => { committed.current = null; };
    const offOverrides = scene.overrides.subscribe(stale);
    const offScroll = scene.scroll?.subscribe(stale);
    return () => { offOverrides(); offScroll?.(); };
  }, [scene]);
  return useCallback((): Bounds | null => {
    const version = scene.getVersion();
    const typography = paintsOwn === undefined ? `${faceGeneration()}/${textEngineGeneration()}` : '';
    const view = getView?.() ?? null;
    const camera = cameraKey(scene, view, paintsOwn !== undefined && paintsOwn !== assumePainted);
    const excluded = layerIsPainted && new Set(scene.layers.filter((layer) => !layerIsPainted(layer.id)).map((layer) => layer.id));
    const layers = excluded?.size ? JSON.stringify([...excluded]) : '';
    let held = committed.current;
    if (held === null || held.scene !== scene || held.boundsOf !== boundsOf || held.ownBoundsOf !== ownBoundsOf || held.paintsOwn !== paintsOwn
      || held.poseOf !== committedPoseOf || held.version !== version || held.typography !== typography || held.camera !== camera || held.layers !== layers) {
      const hidden = excluded?.size ? hiddenLayerIds(scene) : null;
      const poseOf = (node: Node<unknown, string, TPose>) =>
        committedPoseOf(node.id) ?? node.pose;
      const options = {
        ...(excluded?.size ? { layerDraws: (id: string) => !excluded.has(id) && hidden?.has(id) !== true } : {}),
        // `boundsOf` answers in the camera's world, and a clip and a copy are made in their layer's.
        ...(view ? { scale: view.scale, planeOf: createLayerPlaneLookup(scene.layers, view) } : {}),
      };
      const geometryBounds = sceneContentBounds(scene, boundsOf, poseOf, {
        ...options,
        ...(ownBoundsOf ? { ownBoxOf: (id, clips) => ownBoundsOf(id, clips, paintsOwn) } : {}),
      });
      const bounds = paintsOwn === undefined ? unionAabb([geometryBounds, contentLabelBounds(scene, poseOf, options)]) : geometryBounds;
      held = { scene, boundsOf, ownBoundsOf, paintsOwn, poseOf: committedPoseOf, version, typography, camera, layers, bounds };
      committed.current = held;
    }
    return unionAabb([held.bounds, gestureBoundsOf(gestureSource, previewBoundsOf, addedBounds)]);
  }, [scene, boundsOf, ownBoundsOf, paintsOwn, committedPoseOf, gestureSource, previewBoundsOf, addedBounds, getView, layerIsPainted]);
}

/** What of the camera a committed box can depend on: its scale, and where it looks if a custom painter or parallax layer reads it. */
function cameraKey(scene: Scene<unknown, string, unknown>, view: View | null, customPaint: boolean): string {
  if (view === null) return '';
  const scale = `${view.scale.x},${view.scale.y}`;
  return customPaint || scene.layers.some((l) => l.parallax) ? `${scale}@${view.x},${view.y}` : scale;
}

const assumePainted: PaintsOwn = () => true;

/**
 * Whether a node a canvas paints through scene slot `slot` paints anything itself: what its `drawOne` answers, or true
 * where that cannot be asked, as of a worker or a layer drawn whole. `undefined` for the kit's own painter.
 */
export function paintsOwnIn<TNode extends { id: string }, TPose>(
  slot: LayersMap<TNode, TPose>['scene'], inWorker: boolean, getView: () => View,
): PaintsOwn | undefined {
  if (inWorker || !slot || isCustomEntry(slot) || !slot.drawOne) return assumePainted;
  const { drawOne } = slot;
  if ((drawOne as unknown) === defaultDrawOne) return undefined;
  return (node, pose) => drawOne(node as unknown as TNode, pose as TPose, getView()).length > 0;
}
