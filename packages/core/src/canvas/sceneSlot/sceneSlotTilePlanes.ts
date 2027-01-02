import type { View } from 'core/viewport/view';
import type { Node } from 'core/scene/types';
import type { TileOptions } from 'core/layers/tiles';
import { composedReads } from '../bounds/adapterWorldPose';
import { crossesPlanes, layerPlanes, layerZooms } from '../reach/planeCrossings';
import { viewOfPlane, type HierarchicalAdapter } from './buildSceneTree';
import type { WiredSceneSlot } from './buildSceneLayer';

type PlaneNode = Node<unknown, string, unknown>;
type SlotLayer = ReturnType<HierarchicalAdapter<unknown, unknown>['getLayers']>[number];

/** The adapter's child lists define the walk, even when its nodes have no parent field. */
function bareCrosses<TNode extends { id: string }, TPose>(
  cfg: WiredSceneSlot<TNode, TPose>, adapter: HierarchicalAdapter<TNode, TPose>, layers: readonly SlotLayer[], layer: string,
): boolean {
  const planes = layerPlanes(layers);
  if (planes === null) return false;
  const rungs = { zooms: layerZooms(layers), shapes: cfg.shapes, lod: cfg.lod };
  const parents = new Map<string, string | null>();
  const getParent = (id: string) => parents.get(id) ?? null;
  const reads = composedReads({
    getNode: (id) => adapter.getNode(id), getParent, getChildren: (id) => adapter.getChildren(id), getPose: (id) => adapter.getPose(id),
    ...(adapter.composePose ? { composePose: adapter.composePose.bind(adapter) } : {}),
    ...(adapter.childFrame ? { childFrame: adapter.childFrame.bind(adapter) } : {}),
  }, (id) => adapter.getPose(id));
  const nodeAt = (id: string) => adapter.getNode(id) as PlaneNode | undefined;
  const drawnPose = (node: PlaneNode) => {
    const pose = reads.getWorldPose ? reads.getWorldPose(node.id) : adapter.getPose(node.id);
    return cfg.drawnPose ? cfg.drawnPose(node as unknown as TNode, pose) : pose;
  };
  const flagsOf = cfg.flagsOf?.();
  const shown = (node: PlaneNode) => flagsOf ? flagsOf(node as unknown as TNode) as unknown as PlaneNode : node;
  const customClip = cfg.clipOf ? () => true : undefined;
  const stack: (string | null)[] = [null];
  while (stack.length > 0) {
    const parent = stack.pop()!;
    for (const id of adapter.getChildren(parent)) {
      if (parents.has(id)) continue;
      parents.set(id, parent);
      const node = nodeAt(id);
      if (!node) continue;
      if (node.layer === layer && crossesPlanes(node, planes, nodeAt, drawnPose, shown, rungs, (n) => getParent(n.id), customClip)) return true;
      stack.push(id);
    }
  }
  return false;
}

export function sceneTilePlane<TNode extends { id: string }, TPose>(
  cfg: WiredSceneSlot<TNode, TPose>, adapter: HierarchicalAdapter<TNode, TPose>, layer: string,
  source: ReturnType<NonNullable<WiredSceneSlot<TNode, TPose>['tileSourceFor']>> | undefined, custom: TileOptions['plane'],
): (view: View) => View | null {
  return (view) => {
    const camera = cfg.cameraFor ? cfg.cameraFor(view) : view;
    const layers = adapter.getLayers();
    if (camera === null || !layers.some((l) => l.parallax !== undefined)) return custom ? custom(view) : view;
    const crosses = source ? source.crossesPlanes?.() === true : bareCrosses(cfg, adapter, layers, layer);
    if (crosses || cfg.proposed?.()?.crossesPlanes(layer, cfg.lod)) return null;
    return custom ? custom(view) : viewOfPlane(view, camera, layers.find((l) => l.id === layer)?.parallax);
  };
}
