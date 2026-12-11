/**
 * What a tiled scene layer learns from the scene: where its content lies, for the floor, and the
 * boxes each change moved, before and after, for the tiles to mark stale. A reach tree of its own
 * reports them, boxing paint at a coarse scale; how far paint sized in screen pixels reaches past
 * each box goes beside it, for the host to grow it by at each tile's level.
 */
import type { TileBox } from '@weasel-js/tiles';
import type { View } from 'core/viewport/view';
import { asNodeId, type Node, type Scene } from 'core/scene/types';
import type { TileDamage } from 'core/layers/tiles';
import type { PaintBoundsFn } from '../paintCull';
import { createReachTree } from './reachTree';
import { BOX_SOME, type ReachSource } from './reachTypes';
import { createLayerTags, sceneReachSource } from './sceneVisibility';

type AnyNode = Node<unknown, string, unknown>;

/** The scale paint is boxed at: a `{ px }` stroke is boxed as it draws 16 times zoomed out. */
const BOX_SCALE = 1 / 16;
/** The second scale paint is boxed at: what a box loses between the two is its paint sized in screen pixels. */
const FINE_SCALE = 1;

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
  const queues = new Map<string, (Float64Array | 'all')[]>();
  // Layers sharing the last bit take each other's damage.
  const bitOf = createLayerTags(scene.layers);
  const sourceAt = (scale: number): ReachSource => {
    const view: View = { x: 0, y: 0, scale: { x: scale, y: scale } };
    const octaves = new Map<string, View>(scene.layers.map((l) => [l.id, view]));
    return sceneReachSource(scene as never, paintBounds as PaintBoundsFn<AnyNode, unknown>, toPose as never, octaves, bitOf);
  };
  const reach = withReachPx(sourceAt(BOX_SCALE), sourceAt(FINE_SCALE));
  const reachOfBox = new WeakMap<Float64Array, number>();
  const tree = createReachTree(reach.source, undefined, (box, id, tags) => {
    // A box with no id is a copying container's whole reach, which reaches as far as any node it holds.
    if (box !== 'all') reachOfBox.set(box, id === undefined ? reach.widest() : reach.of(id));
    for (const [l, q] of queues) if (tags === undefined || (tags & (1 << bitOf(l))) !== 0) enqueue(q, box);
  });
  const reachPx = (box: TileBox): number => (box instanceof Float64Array ? reachOfBox.get(box) ?? 0 : 0);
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
          reach.prune((id) => scene.get(asNodeId(id)) !== undefined);
          const boxes = queue.splice(0);
          return boxes[0] === 'all' ? 'all' : (boxes as Float64Array[]);
        },
        reachPx,
      },
    };
  };
  // One source per layer: a second queue for it would collect damage beside the first, which nothing drains.
  const made = new Map<string, SceneTileSource>();
  return (layer) => made.get(layer) ?? made.set(layer, sourceFor(layer)).get(layer)!;
}

/**
 * `coarse`, which a reach tree reads, keeping each node's reach in screen pixels past its box: the world
 * units the box loses when boxed at `fine`'s scale rather than `coarse`'s, as screen pixels.
 */
function withReachPx(coarse: ReachSource, fine: ReachSource) {
  const pxOf = new Map<string, number>();
  let widest = 0;
  let kept = 0;
  const scratch = new Float64Array(2 * coarse.dim);
  const perPx = 1 / BOX_SCALE - 1 / FINE_SCALE;
  const source: ReachSource = {
    ...coarse,
    ownBox(id, out, at) {
      const kind = coarse.ownBox(id, out, at);
      if (kind !== BOX_SOME || fine.ownBox(id, scratch, 0) !== BOX_SOME) {
        pxOf.delete(id);
        return kind;
      }
      let px = 0;
      for (let i = 0; i < coarse.dim; i++) {
        px = Math.max(px, scratch[i]! - out[at + i]!, out[at + coarse.dim + i]! - scratch[coarse.dim + i]!);
      }
      px /= perPx;
      if (px > 0) pxOf.set(id, px);
      else pxOf.delete(id);
      widest = Math.max(widest, px);
      return kind;
    },
  };
  return {
    source,
    of: (id: string): number => pxOf.get(id) ?? 0,
    widest: (): number => widest,
    /** Forget nodes `has` no longer holds, once the map has doubled since it last did. */
    prune(has: (id: string) => boolean): void {
      if (pxOf.size <= Math.max(64, 2 * kept)) return;
      for (const id of pxOf.keys()) if (!has(id)) pxOf.delete(id);
      kept = pxOf.size;
    },
  };
}
