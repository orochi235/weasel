/**
 * What a tiled scene layer learns from the scene: where its content lies, for the floor, and the
 * boxes each change moved, before and after, for the tiles to mark stale. A reach tree of its own
 * reports them, boxing paint at a coarse scale so a stroke sized in screen pixels is boxed as wide
 * as it can draw at any level a tile is baked at.
 */
import type { TileBox } from '@weasel-js/tiles';
import type { View } from 'core/viewport/view';
import type { Node, Scene } from 'core/scene/types';
import type { TileDamage } from 'core/layers/tiles';
import type { PaintBoundsFn } from '../paintCull';
import { createReachTree } from './reachTree';
import { sceneReachSource } from './sceneVisibility';

type AnyNode = Node<unknown, string, unknown>;

/** The tag bits a node's layer can take; the last is shared by every layer past it. */
const TAG_BITS = 30;

/** The scale paint is boxed at: a `{ px }` stroke is boxed as it draws 16 times zoomed out. */
const BOX_SCALE = 1 / 16;

/** The boxes a layer's queue holds before it stands for them all with `'all'`. */
const QUEUE_CAP = 256;

/** Queue a damaged box, collapsing to `'all'` past the cap so a layer that stops reading holds one entry. */
function enqueue(q: (Float64Array | 'all')[], box: Float64Array | 'all'): void {
  if (q[0] === 'all') return;
  if (box === 'all' || q.length >= QUEUE_CAP) q.splice(0, q.length, 'all');
  else q.push(box);
}

/** What a tiled layer of the scene reads. */
export interface SceneTileSource {
  /** The world box the layer's nodes reach, or null for none. */
  bounds(): TileBox | null;
  damage: TileDamage;
}

/** Per scene layer, the bounds and damage of a tiled scene layer, over one reach tree for the scene. */
export function createSceneTileSources<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  paintBounds: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
): (layer: string) => SceneTileSource {
  const view: View = { x: 0, y: 0, scale: { x: BOX_SCALE, y: BOX_SCALE } };
  const octaves = new Map<string, View>(scene.layers.map((l) => [l.id, view]));
  const queues = new Map<string, (Float64Array | 'all')[]>();
  // A bit per layer, kept for the tree's life so a node's tags still name the layer it was boxed on after the
  // layers reorder; past the last bit, layers share one and take each other's damage.
  const bits = new Map<string, number>();
  const bitOf = (layer: string): number => {
    let bit = bits.get(layer);
    if (bit === undefined) bits.set(layer, (bit = Math.min(bits.size, TAG_BITS)));
    return bit;
  };
  const source = sceneReachSource(scene as never, paintBounds as PaintBoundsFn<AnyNode, unknown>, toPose as never, octaves, bitOf);
  const tree = createReachTree(source, undefined, (box, _id, tags) => {
    for (const [l, q] of queues) if (tags === undefined || (tags & (1 << bitOf(l))) !== 0) enqueue(q, box);
  });
  const sourceFor = (layer: string): SceneTileSource => {
    const queue: (Float64Array | 'all')[] = [];
    queues.set(layer, queue);
    return {
      // The whole scene's reach, which holds every layer's: the floor errs wide rather than short.
      bounds: () => {
        tree.ensure();
        const r = tree.reachOf(null);
        return r === 'all' ? null : r;
      },
      damage: {
        since: () => {
          tree.ensure();
          const boxes = queue.splice(0);
          return boxes[0] === 'all' ? 'all' : (boxes as Float64Array[]);
        },
      },
    };
  };
  // One source per layer: a second queue for it would collect damage beside the first, which nothing drains.
  const made = new Map<string, SceneTileSource>();
  return (layer) => made.get(layer) ?? made.set(layer, sourceFor(layer)).get(layer)!;
}
