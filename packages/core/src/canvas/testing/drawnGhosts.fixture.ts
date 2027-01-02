/** The two ghost layers of `<SceneCanvas>` drawn over a drawn scene, as {@link DrawnItem}s. Test-only. */
import { renderHook } from '@testing-library/react';
import type { Rect } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { PoseRemoval } from 'core/scene/poseWrites/poseWrites';
import type { NodeId } from 'core/scene/types';
import type { Departures } from '../../animation/departures';
import type { GesturePreviewSource } from '../frame/gestureBounds';
import { wireSceneSlotToScene } from '../sceneSlot/sceneSlotWiring';
import { useDepartureGhostLayer } from '../SceneCanvas/useDepartureGhostLayer';
import { usePreviewGhostLayer } from '../SceneCanvas/usePreviewGhostLayer';
import { drawMarked, type DrawnData, type DrawnNode, type DrawnScene, type DrawnSpec } from './drawnScene.fixture';
import { paintedItems, type DrawnItem } from './drawnItems.fixture';

const DIMS = { width: 1000, height: 1000, dpr: 1 };

/** The scene slot as `<SceneCanvas>` wires it, its ghosts opaque. */
const slotOf = (scene: DrawnScene) => wireSceneSlotToScene({ drawOne: drawMarked as never, ghostAlpha: 1 }, scene);

/** What the preview ghost draws while a move carries `dragged` and everything under them. */
export function previewGhostItems(
  scene: DrawnScene, spec: Pick<DrawnSpec, 'view'>, dragged: ReadonlyMap<string, { pose: Rect; data: DrawnData | null }>,
): DrawnItem[] {
  const ids: string[] = [];
  const take = (id: string) => { ids.push(id); scene.childrenOf(id as NodeId).forEach(take); };
  for (const id of dragged.keys()) take(id);
  const source: GesturePreviewSource = {
    previewIds: () => new Set(ids),
    previewPose: (id) => dragged.get(id)?.pose ?? null,
    previewData: (id) => {
      const value = dragged.get(id)?.data;
      return value == null ? undefined : { base: scene.get(id as NodeId)?.data, value };
    },
  };
  const { result } = renderHook(() => usePreviewGhostLayer({ scene, sceneSlot: slotOf(scene) as never }));
  return paintedItems(result.current.draw({ getPreviewSources: () => [source] }, spec.view, DIMS) as DrawCommand[]);
}

/** Remove `id`, and answer the removal a canvas hears of. */
export function sentAway(scene: DrawnScene, id: NodeId): PoseRemoval<Rect, DrawnNode> {
  const gone: PoseRemoval<Rect, DrawnNode>[] = [];
  const off = scene.onPoseWrite((_writes, removed) => { gone.push(...removed as readonly PoseRemoval<Rect, DrawnNode>[]); });
  scene.unlocked(() => scene.remove(id));
  off();
  return gone[0]!;
}

/** What the departure ghost draws of `removal` as its glide starts. */
export function departureGhostItems(scene: DrawnScene, spec: Pick<DrawnSpec, 'view'>, removal: PoseRemoval<Rect, DrawnNode>): DrawnItem[] {
  const departures: Departures<Rect, DrawnNode> = {
    leave: () => {}, recall: () => undefined, shown: () => [{ removal, pose: removal.pose, alpha: 1 }], subscribe: () => () => {}, dispose: () => {},
  };
  const { result } = renderHook(() => useDepartureGhostLayer({ scene, sceneSlot: slotOf(scene) as never, departures: departures as never }));
  return paintedItems(result.current.draw(undefined, spec.view, DIMS) as DrawCommand[]);
}
