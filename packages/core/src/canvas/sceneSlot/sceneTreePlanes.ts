import type { DrawCommand } from '@weasel-js/renderer';
import type { View } from 'core/viewport/view';
import { deriveParallaxView, planeMap, type ParallaxOptions, type PlaneMap } from 'core/viewport/parallax';
import { createLayerPlaneLookup } from '../picking/pickWalk';
import { clipCarrier, copyCarrier, planeTransform } from '../picking/planeClips';
import type { Carriers } from './sceneTreePaint';
import type { HierarchicalAdapter, SceneTreeOptions, SubtreeCull, SubtreeCullFor } from './buildSceneTree';

/** `view` as it reaches a plane `m` maps the camera's world into: the view that puts a point of
 *  the plane's world under the pixel its camera-world point lands on. */
function viewInPlane(view: View, m: PlaneMap): View {
  return {
    x: m.offset.x + m.scale.x * view.x,
    y: m.offset.y + m.scale.y * view.y,
    scale: { x: view.scale.x / m.scale.x, y: view.scale.y / m.scale.y },
  };
}

/** The view a layer with `parallax` is painted through when `view` shows a scene whose planes are placed from
 *  `camera`: `view` itself for a layer with none, and for every layer with `camera` null. */
export function viewOfPlane(view: View, camera: View | null, parallax: ParallaxOptions | undefined): View {
  if (camera === null || !parallax) return view;
  return camera === view ? deriveParallaxView(view, parallax) : viewInPlane(view, planeMap(camera, parallax));
}

/** The view each parallax layer is painted through, or null when none is a plane. */
function planeViewsOf(
  layers: readonly { id: string; parallax?: ParallaxOptions }[],
  view: View,
  camera: View | null,
): Map<string, View> | null {
  let out: Map<string, View> | null = null;
  for (const l of layers) if (camera !== null && l.parallax) (out ??= new Map()).set(l.id, viewOfPlane(view, camera, l.parallax));
  return out;
}

/** The filter `prune` answers for a walk painting the visible layers but those in `leave`, or `forLayer` alone. */
function pruneFor(
  prune: SubtreeCullFor,
  layers: readonly { id: string; visible: boolean }[],
  forLayer: string | undefined,
  leave: ReadonlySet<string> | undefined,
  viewOf: (layer: string) => View,
): SubtreeCull {
  const painting = new Set<string>();
  for (const l of layers) if (l.visible && (forLayer === undefined || l.id === forLayer) && !leave?.has(l.id)) painting.add(l.id);
  return prune(viewOf, painting);
}

export function prepareLayers(
  layers: ReturnType<HierarchicalAdapter<unknown, unknown>['getLayers']>,
  view: View,
  { camera = view, prune, forLayer, leave }: Pick<SceneTreeOptions<unknown, unknown>, 'camera' | 'prune' | 'forLayer' | 'leave'>,
) {
  const buckets = new Map<string, DrawCommand[]>();
  for (const layer of layers) if (layer.visible) buckets.set(layer.id, []);
  const planes = camera === null ? null : createLayerPlaneLookup(layers, camera);
  const planeViews = planeViewsOf(layers, view, camera);
  const keep = prune ? pruneFor(prune, layers, forLayer, leave, (layer) => planeViews?.get(layer) ?? view) : null;
  const carry: Carriers = { clip: clipCarrier(planes), copy: copyCarrier(planes) };
  return { buckets, planes, planeViews, keep, carry };
}

/** One group per visible layer the walk paints, in `layers` order, a plane's carrying its transform. */
export function layerGroupsOf(
  layers: readonly { id: string; visible: boolean }[],
  forLayer: string | undefined,
  buckets: ReadonlyMap<string, DrawCommand[]>,
  planes: ReturnType<typeof createLayerPlaneLookup> | null,
): DrawCommand[] {
  const out: DrawCommand[] = [];
  for (const layer of layers) {
    if (!layer.visible) continue;
    if (forLayer !== undefined && layer.id !== forLayer) continue;
    const children = buckets.get(layer.id) ?? [];
    const map = planes?.(layer.id) ?? null;
    const transform = map ? planeTransform(map, null) : undefined;
    out.push(transform ? { kind: 'group', transform, children } : { kind: 'group', children });
  }
  return out;
}
