/** What a world point lands on in a scene, by the pose walk, the caller's `geometry.pickEvery` or the id frame. */
import { createPart } from '@weasel-js/registry';
import { useMemo } from 'react';
import { passesPickGates, pickWalk, scenePickSource, type PickCandidate, type ViewPickGates } from 'canvas/picking/pickWalk';
import type { View } from 'core/viewport/view';
import type { Scene } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { composeAlphaFor } from '../sceneSlot/sceneSlotWiring';
import { scenePointQuery } from './scenePointQuery';
import type { SceneCanvasGeometry } from './geometryProps';
import type { WorldPoint } from '@weasel-js/routing';
import { pixelPickEvery } from '../pixelReads/pixelPick';
import { scenePickIds } from '../pixelReads/scenePickIds';
import type { ViewRegistry } from '../subviews/viewRegistry';
import type { PickView, UseScenePickersArgs } from './useScenePickers';

/** A pick view that names a whole camera, or null. */
export function cameraOf(v: Pick<PickView, 'scale' | 'x' | 'y'> | null): View | null {
  return v && typeof v.x === 'number' && typeof v.y === 'number'
    ? { x: v.x, y: v.y, scale: v.scale }
    : null;
}

/** Every id under a world point, back-to-front: the caller's `geometry.pickEvery` or the pose
 *  walk, less whatever `isPointerInteractive` rejects. */
export function usePointPick<TData, TLayer extends string, TPose>(args: {
  scene: Scene<TData, TLayer, TPose>;
  sceneSlotEnabled: boolean;
  d: PoseDescriptor<TPose>;
  pickEveryProp: SceneCanvasGeometry['pickEvery'];
  shapePicking: boolean;
  pickTolerancePx: number;
  getView: UseScenePickersArgs<TData, TLayer, TPose>['getView'];
  alphaOf: ((id: string) => number) | undefined;
  layerIsPainted: ((layer: string) => boolean) | undefined;
  layerRanks: ViewPickGates['layerRanks'];
  isPointerInteractive: ((id: string) => boolean) | undefined;
  readIds: UseScenePickersArgs<TData, TLayer, TPose>['readIds'];
  lod: UseScenePickersArgs<TData, TLayer, TPose>['lod'];
  viewRegistry: Pick<ViewRegistry, 'get'> | null;
}): (world: WorldPoint, view?: PickView | null) => string[] {
  const {
    scene, sceneSlotEnabled, d, pickEveryProp, shapePicking, pickTolerancePx, getView,
    alphaOf, layerIsPainted, layerRanks, isPointerInteractive, readIds, lod, viewRegistry,
  } = args;
  // Default pickEvery: walk renderOrder() forward (back-to-front) and collect
  // every node whose pose contains the world point. Order matches the
  // `useSelectTool` contract — last element is the topmost — so `topmostOf`
  // picks correctly. Wraps the caller's `pickEvery` (string-or-null) into the
  // array form `useSelectTool` expects. `poseContainsRotated` reads
  // `pose.rotation` directly (the kit's one rotation convention), so rotated
  // shapes pick against their rendered, rotated body without a per-demo override.
  const walk = useMemo(() => {
    if (!sceneSlotEnabled) return (): string[] => [];
    const overrideAlpha = pickEveryProp ? composeAlphaFor(scene) : undefined;
    return (world: WorldPoint, view?: PickView | null): string[] => {
      if (pickEveryProp) {
        const gate = view?.layerIsPainted ?? layerIsPainted;
        const ranks = view?.layerRanks ?? layerRanks;
        const r = view?.viewId != null || gate || ranks
          ? pickEveryProp(world, {
            ...(view?.viewId != null ? { viewId: view.viewId } : {}),
            ...(gate ? { layerIsPainted: gate } : {}), ...(ranks ? { layerRanks: ranks } : {}),
          })
          : pickEveryProp(world);
        if (r == null) return [];
        const hits = Array.isArray(r) ? r : [r];
        // The caller is handed the layer gate but not the alpha gate, so that one is applied here.
        const alpha = view?.alphaOf ?? alphaOf ?? overrideAlpha;
        return alpha ? hits.filter((id) => alpha(id) > 0) : hits;
      }
      const own = getView?.() ?? null;
      const asked = view ?? own;
      const read = readIds?.();
      if (read && own && askedOwnView(view, own, viewRegistry)) {
        const camera = cameraOf(own);
        if (camera) {
          const screen = {
            x: (world.x - camera.x) * camera.scale.x, y: (world.y - camera.y) * camera.scale.y,
          };
          const hits = pixelPickEvery(read, scenePickIds(scene), screen, pickTolerancePx, paintOrderOf(scene, layerRanks?.() ?? null));
          if (hits) return reachableHits(scene, hits, { alphaOf, layerIsPainted });
        }
      }
      const viewAlpha = view?.alphaOf ?? alphaOf;
      const viewLayers = view?.layerIsPainted ?? layerIsPainted;
      const viewRanks = view?.layerRanks ?? layerRanks;
      const camera = cameraOf(asked);
      const rungs = pickLod(view, own, viewRegistry, lod);
      // No `getPose`: the scene's painted poses are the adapter's world poses
      // (`useScenePickers.index.test.tsx`), and they let the index serve the walk.
      const src = scenePickSource<TData, TLayer, TPose>(scene, {
        index: { descriptor: d as PoseDescriptor<unknown> },
        ...(viewAlpha ? { alphaOf: viewAlpha } : {}),
        ...(viewLayers ? { layerIsPainted: viewLayers } : {}),
        ...(viewRanks ? { layerRanks: viewRanks } : {}),
        ...(camera ? { camera } : {}),
        ...(rungs ? { lod: rungs } : {}),
      });
      const pointQuery = scenePointQuery<TPose>(d as PoseDescriptor<unknown>, shapePicking, pickTolerancePx);
      return pickWalk<TPose>(src, pointQuery(world.x, world.y, asked?.scale ?? { x: 1, y: 1 }));
    };
  }, [scene, sceneSlotEnabled, pickEveryProp, shapePicking, pickTolerancePx, getView,
      alphaOf, layerIsPainted, layerRanks, d, readIds, lod, viewRegistry]);
  const wiredHitBody = useMemo(() => {
    if (!isPointerInteractive) return walk;
    return (world: WorldPoint, view?: PickView | null): string[] =>
      walk(world, view).filter((id) => isPointerInteractive(id) !== false);
  }, [walk, isPointerInteractive]);
  return wiredHitBody;
}

/** `hits` less what the shape walk passes over and an id frame cannot know: a locked node, one
 *  that is not pickable, one on an annotation layer, and one the surface's gates hide or fade to nothing. */
function reachableHits<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, hits: string[], gates: ViewPickGates,
): string[] {
  const src = scenePickSource(scene, {
    ...(gates.alphaOf ? { alphaOf: gates.alphaOf } : {}),
    ...(gates.layerIsPainted ? { layerIsPainted: gates.layerIsPainted } : {}),
  });
  return hits.filter((id) => {
    const node = scene.get(asNodeId(id));
    return node !== undefined && passesPickGates(src, node as unknown as PickCandidate<TPose>);
  });
}

export function pickLod(
  view: PickView | null | undefined, own: PickView | null,
  registry: Pick<ViewRegistry, 'get'> | null, lod: UseScenePickersArgs<unknown, string, unknown>['lod'],
) {
  const inner = view?.viewId != null && registry?.get(view.viewId) ? view.viewId : null;
  return inner !== null || (own && askedOwnView(view, own, registry)) ? lod?.(inner) : undefined;
}

/** Whether a pick asked with `view` is asked for the surface's own camera and gates, which
 *  are what its id frames were painted with. An id the canvas's view registry does not hold asks with the surface's. */
function askedOwnView(
  view: PickView | null | undefined, own: Pick<PickView, 'scale' | 'x' | 'y'>, registry: Pick<ViewRegistry, 'get'> | null,
): boolean {
  if (!view) return true;
  if (view.viewId != null && registry?.get(view.viewId)) return false;
  if (view.alphaOf || view.layerIsPainted || view.layerRanks) return false;
  return view.scale.x === own.scale.x && view.scale.y === own.scale.y
    && (view.x === undefined || view.x === own.x) && (view.y === undefined || view.y === own.y);
}

/** Each node's place in a render order, cached until a structural edit. */
const ORDER = createPart((nodes: readonly { id: string }[]) => {
  const index = new Map<string, number>();
  for (let i = 0; i < nodes.length; i++) index.set(nodes[i].id, i);
  return index;
});

/** Each node's place in `scene`'s paint order, its layer's place in the view first where the view moves them. */
function paintOrderOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, ranks: ReadonlyMap<string, number> | null,
): (id: string) => number {
  const at = ORDER(scene.renderOrderNodes());
  if (ranks === null) return (id) => at.get(id) ?? -1;
  return (id) => (ranks.get(scene.get(asNodeId(id))?.layer ?? '') ?? -1) * at.size + (at.get(id) ?? -1);
}
