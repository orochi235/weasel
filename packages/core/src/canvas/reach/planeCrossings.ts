/**
 * Which nodes are drawn through a clip or a copy made on another parallax plane. Such a node moves against
 * what cuts it as the camera moves, so no picture of its layer holds from one view to the next and its layer
 * cannot be kept as tiles.
 */
import type { LayerRecord, Node, Scene } from 'core/scene/types';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import { asNodeId } from 'core/scene/types';
import { ownCopiesOf } from '../bounds/copiesAbove';
import { drawnScenePoseOf } from '../bounds/drawnScenePose';
import { lodChangesChildren, type LodOptions } from '../lod/lodWalk';
import { nodeShapesOf, type NodeShapes } from '../shapeTrait/nodeShapeRegistry';
import { planeKey } from 'core/viewport/parallax';

type AnyNode = Node<unknown, string, unknown>;

/** The crossing nodes of a scene, checked one at a time as the scene's changes name them. */
export interface PlaneCrossings {
  /** Take in what `id` is now. Costs nothing while no layer is a plane. */
  check(id: string): void;
  childrenChanged(id: string): void;
  /** The scene's layers may have changed: read them again before the next check. Every node is checked again after
   *  it, so the crossings found so far are dropped. */
  layersMoved(): void;
  /** `id` left the scene, or with `null` every node did: forget it. */
  dropped(id: string | null): void;
  /** Whether a node on `layer` crosses planes. */
  on(layer: string): boolean;
  /** How many nodes it holds as crossing, for a memory reading. */
  size(): number;
}

export { planeKey };

/** Each layer's plane, or null while every layer follows the camera. */
export function layerPlanes(layers: readonly Pick<LayerRecord<string>, 'id' | 'parallax'>[]): ReadonlyMap<string, string> | null {
  const planes = new Map(layers.map((l) => [l.id, planeKey(l.parallax)]));
  for (const k of planes.values()) if (k !== '') return planes;
  return null;
}

export function layerZooms(layers: readonly Pick<LayerRecord<string>, 'id' | 'parallax'>[]): ReadonlyMap<string, string> {
  return new Map(layers.map(({ id, parallax }) => [id, planeKey({ pan: 1, zoom: parallax?.zoom ?? 1 })]));
}

export interface PlaneRungs {
  zooms: ReadonlyMap<string, string>;
  shapes?: NodeShapes | undefined;
  lod?: LodOptions | undefined;
}

/** Whether a container above `node` on another plane clips or copies it; `nodeAt` looks a parent up. */
export function crossesPlanes(
  node: AnyNode, planes: ReadonlyMap<string, string>,
  nodeAt: (id: string) => AnyNode | undefined, poseOf: (node: AnyNode) => unknown,
  shown: (node: AnyNode) => AnyNode,
  rungs?: PlaneRungs,
  parentOf: (node: AnyNode) => string | null = (node) => node.parent,
  clipOf?: (node: AnyNode) => boolean,
): boolean {
  const own = planes.get(node.layer);
  for (let up = parentOf(node); up !== null;) {
    const above = nodeAt(up);
    if (above === undefined) return false;
    if (rungs && rungs.zooms.get(above.layer) !== rungs.zooms.get(node.layer)
      && lodChangesChildren(shown(above), rungs.shapes, rungs.lod)) return true;
    if (planes.get(above.layer) !== own && clipOf?.(above)) return true;
    if (planes.get(above.layer) !== own && (above.clip || above.clipFromPose || above.copiesFromPose)) {
      const pose = poseOf(above);
      const clips = above.clipFromPose ? above.clipFromPose(pose) != null : above.clip === 'outline';
      if (clips || ownCopiesOf(shown(above), pose).length > 0) return true;
    }
    up = parentOf(above);
  }
  return false;
}

export function createPlaneCrossings<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>, toPose?: (node: Node<TData, TLayer, TPose>) => TPose, lod?: LodOptions,
): PlaneCrossings {
  let planes: ReadonlyMap<string, string> | null | undefined;
  let rungs: PlaneRungs | undefined;
  const crossing = new Set<string>();
  const nodeAt = (id: string) => scene.get(asNodeId(id)) as AnyNode | undefined;
  const planesNow = () => {
    if (planes === undefined) {
      planes = layerPlanes(scene.layers);
      rungs = planes === null ? undefined : { zooms: layerZooms(scene.layers), shapes: nodeShapesOf(scene), lod };
    }
    return planes;
  };
  const drawn = drawnScenePoseOf(scene, toPose) as (node: AnyNode) => unknown;
  const shown = (node: AnyNode) => nodeAsShown(scene.overrides, node);
  const check = (id: string) => {
    const by = planesNow();
    if (by === null) return;
    const node = nodeAt(id);
    if (node && crossesPlanes(node, by, nodeAt, drawn, shown, rungs)) crossing.add(id);
    else crossing.delete(id);
  };
  return {
    check,
    childrenChanged(id) {
      if (planesNow() === null) return;
      const node = nodeAt(id);
      if (!node?.copiesFromPose) return;
      const pending = [...(node.children ?? [])];
      while (pending.length > 0) {
        const child = pending.pop()!;
        check(child);
        for (const descendant of nodeAt(child)?.children ?? []) pending.push(descendant);
      }
    },
    layersMoved() {
      planes = undefined;
      crossing.clear();
    },
    dropped(id) {
      if (id === null) crossing.clear();
      else crossing.delete(id);
    },
    on(layer) {
      if (planesNow() === null) return false;
      for (const id of crossing) if (nodeAt(id)?.layer === layer) return true;
      return false;
    },
    size: () => crossing.size,
  };
}
