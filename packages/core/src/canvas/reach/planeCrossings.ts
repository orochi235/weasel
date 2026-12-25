/**
 * Which nodes are drawn through a clip or a copy made on another parallax plane. Such a node moves against
 * what cuts it as the camera moves, so no picture of its layer holds from one view to the next and its layer
 * cannot be kept as tiles.
 */
import type { LayerRecord, Node, Scene } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import type { ParallaxOptions, ScalarOrXY } from 'core/viewport/parallax';

type AnyNode = Node<unknown, string, unknown>;

/** The crossing nodes of a scene, checked one at a time as the scene's changes name them. */
export interface PlaneCrossings {
  /** Take in what `id` is now. Costs nothing while no layer is a plane. */
  check(id: string): void;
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

const xy = (v: ScalarOrXY): { x: number; y: number } => (typeof v === 'number' ? { x: v, y: v } : v);

/** A name equal for two layers that move together under every camera: '' for one that follows the camera
 *  exactly, configured or not. An anchor counts only on an axis whose pan is not 1, since a plane that pans
 *  with the camera never reads it. */
export function planeKey(p: ParallaxOptions | undefined): string {
  if (p === undefined) return '';
  const pan = xy(p.pan), zoom = xy(p.zoom ?? 1), anchor = p.anchor ?? { x: 0, y: 0 };
  const axis = (k: 'x' | 'y'): string => (pan[k] === 1 && zoom[k] === 1 ? '' : `${pan[k]},${zoom[k]},${pan[k] === 1 ? 0 : anchor[k]}`);
  const x = axis('x'), y = axis('y');
  return x === '' && y === '' ? '' : `${x} ${y}`;
}

/** Each layer's plane, or null while every layer follows the camera. */
export function layerPlanes(layers: readonly Pick<LayerRecord<string>, 'id' | 'parallax'>[]): ReadonlyMap<string, string> | null {
  const planes = new Map(layers.map((l) => [l.id, planeKey(l.parallax)]));
  for (const k of planes.values()) if (k !== '') return planes;
  return null;
}

/** Whether a container above `node` on another plane clips or copies it; `nodeAt` looks a parent up. */
export function crossesPlanes(node: AnyNode, planes: ReadonlyMap<string, string>, nodeAt: (id: string) => AnyNode | undefined): boolean {
  const own = planes.get(node.layer);
  for (let up = node.parent; up !== null;) {
    const above = nodeAt(up);
    if (above === undefined) return false;
    const cuts = above.clip !== undefined || above.clipFromPose !== undefined || above.copiesFromPose !== undefined;
    if (cuts && planes.get(above.layer) !== own) return true;
    up = above.parent;
  }
  return false;
}

export function createPlaneCrossings<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): PlaneCrossings {
  let planes: ReadonlyMap<string, string> | null | undefined;
  const crossing = new Set<string>();
  const nodeAt = (id: string) => scene.get(asNodeId(id)) as AnyNode | undefined;
  const planesNow = () => {
    if (planes === undefined) planes = layerPlanes(scene.layers);
    return planes;
  };
  return {
    check(id) {
      const by = planesNow();
      if (by === null) return;
      const node = nodeAt(id);
      if (node && crossesPlanes(node, by, nodeAt)) crossing.add(id);
      else crossing.delete(id);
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
