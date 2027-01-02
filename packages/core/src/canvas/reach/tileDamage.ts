import type { LodOptions } from '../lod/lodWalk';
/**
 * What a tiled scene layer learns from the scene: where its content lies, for the floor, and the
 * boxes each change moved, before and after, for the tiles to mark stale. A reach tree of its own
 * reports them, boxing paint at a coarse scale; how far paint sized in screen pixels reaches past
 * each box goes beside it, for the host to grow it by at each tile's level.
 */
import { COARSEST_TILE_LEVEL, type TileBox } from '@weasel-js/tiles';
import type { View } from 'core/viewport/view';
import type { Node, Scene } from 'core/scene/types';
import type { TileDamage } from 'core/layers/tiles';
import type { PaintBoundsFn } from '../nodeDraw/paintCull';
import type { PaintOverrides } from '../nodeDraw/paintOverrides';
import { createAnimatedPaintChanges } from './animatedPaint';
import { createPlaneCrossings, type PlaneCrossings } from './planeCrossings';
import { createReachTree } from './reachTree';
import { BOX_ALL, BOX_SOME, type ReachSource } from './reachTypes';
import { createLayerTags, sceneReachSource } from './sceneVisibility';

type AnyNode = Node<unknown, string, unknown>;

/** The scale paint is boxed at: a `{ px }` stroke is boxed as it draws 16 times zoomed out. */
const BOX_SCALE = 1 / 16;
/** The coarsest tile bake reveals pixel-sized paint hidden by wider fixed geometry at BOX_SCALE. */
const COARSE_SCALE = 2 ** COARSEST_TILE_LEVEL;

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
  /** Whether a node of the layer is clipped or copied by a container on another parallax plane, so that its
   *  picture changes as the camera moves and the layer has to be drawn live. */
  crossesPlanes?(): boolean;
}

/** The tiled layers of one view of a scene: each scene layer's source, by its id. */
export interface SceneTileSources {
  (layer: string): SceneTileSource;
  /** Report the nodes `ids` as changed: they paint differently though the scene has not changed, as
   *  under a new alpha. Ids the scene does not hold are passed over. */
  repaint(ids: Iterable<string>): void;
}

/**
 * Per scene layer, the bounds and damage of a tiled scene layer, over one reach tree for the scene.
 * `paintOverrides` answers the animated paint the view lays over the nodes now, whose changes are damage too.
 */
export function createSceneTileSources<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  paintBounds: PaintBoundsFn<Node<TData, TLayer, TPose>, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
  paintOverrides?: () => PaintOverrides | undefined,
  lod?: LodOptions,
): SceneTileSources {
  const made = new Map<string, SceneTileSource>();
  const queues = new Map<string, (Float64Array | 'all')[]>();
  // Layers sharing the last bit take each other's damage.
  const bitOf = createLayerTags(scene.layers);
  const sourceAt = (scale: number): ReachSource => {
    const view: View = { x: 0, y: 0, scale: { x: scale, y: scale } };
    const octaves = new Map<string, View>(scene.layers.map((l) => [l.id, view]));
    return sceneReachSource(scene as never, paintBounds as PaintBoundsFn<AnyNode, unknown>, toPose as never, octaves, bitOf);
  };
  const reach = withReachPx(sourceAt(BOX_SCALE), sourceAt(COARSE_SCALE));
  const reachOfBox = new WeakMap<Float64Array, number>();
  const crossings = createPlaneCrossings(scene, toPose, lod);
  const asked = withAsked(withCrossings(reach.source, crossings));
  const animated = createAnimatedPaintChanges();
  const tree = createReachTree({
    ...asked.source,
    changesSince(token) {
      const changed = asked.source.changesSince(token);
      if (changed.ids === 'unknown' && queues.size > 0) {
        const layers = new Set<string>(scene.layers.map((layer) => layer.id));
        for (const id of queues.keys()) {
          if (layers.has(id)) continue;
          queues.delete(id);
          made.delete(id);
        }
      }
      return changed;
    },
  }, undefined, (box, id, tags, grow = 1) => {
    // A box with no id is a copying container's whole reach, which reaches as far as any node it holds. A copy
    // that magnifies what it paints widens a screen-sized stroke by as much.
    if (box !== 'all') reachOfBox.set(box, (id === undefined ? reach.widest() : reach.of(id)) * Math.max(1, grow));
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
          asked.add(animated(paintOverrides?.()));
          tree.ensure();
          if (queues.get(layer) !== queue) return 'all';
          const boxes = queue.splice(0);
          return boxes[0] === 'all' ? 'all' : (boxes as Float64Array[]);
        },
        reachPx,
      },
      crossesPlanes: () => {
        tree.ensure();
        return crossings.on(layer);
      },
    };
  };
  // One source per layer: a second queue for it would collect damage beside the first, which nothing drains.
  return Object.assign((layer: string) => made.get(layer) ?? made.set(layer, sourceFor(layer)).get(layer)!, { repaint: asked.add });
}

/** `source`, telling `crossings` of each node the tree boxes and drops. */
export function withCrossings(source: ReachSource, crossings: PlaneCrossings): ReachSource {
  return {
    ...source,
    changesSince: (token) => {
      const changed = source.changesSince(token);
      // A layer's parallax changing names no node, so every node is boxed again after it.
      if (changed.ids === 'unknown') crossings.layersMoved();
      else for (const parent of changed.parents) if (parent !== null) crossings.childrenChanged(parent);
      return changed;
    },
    ownBox: (id, out, at) => {
      crossings.check(id);
      return source.ownBox(id, out, at);
    },
    dropped: (id) => {
      crossings.dropped(id);
      source.dropped?.(id);
    },
  };
}

/** `source`, its next answer of what changed naming the ids `add` was given since the last one too. */
function withAsked(source: ReachSource): { source: ReachSource; add(ids: Iterable<string>): void } {
  const asked = new Set<string>();
  return {
    add: (ids) => { for (const id of ids) asked.add(id); },
    source: {
      ...source,
      changesSince: (token) => {
        const changed = source.changesSince(token);
        if (asked.size === 0) return changed;
        const ids = changed.ids === 'unknown' ? changed.ids : new Set<string>([...changed.ids, ...asked]);
        asked.clear();
        return { ...changed, ids } as typeof changed;
      },
    },
  };
}

/**
 * Grow the reference box by the slope to the coarsest box. The outer edge of a union of fixed
 * shapes with pixel margins is convex in world units per pixel, so this slope bounds intermediate levels.
 */
function withReachPx(reference: ReachSource, coarsest: ReachSource) {
  const pxOf = new Map<string, number>();
  let widest = 0;
  const scratch = new Float64Array(2 * reference.dim);
  const perPx = 1 / COARSE_SCALE - 1 / BOX_SCALE;
  const source: ReachSource = {
    ...reference,
    ownBox(id, out, at) {
      const kind = reference.ownBox(id, out, at);
      const coarseKind = kind === BOX_SOME ? coarsest.ownBox(id, scratch, 0) : kind;
      if (kind !== BOX_SOME || coarseKind !== BOX_SOME) {
        pxOf.delete(id);
        return coarseKind === BOX_ALL ? BOX_ALL : kind;
      }
      let px = 0;
      for (let i = 0; i < reference.dim; i++) {
        px = Math.max(px, out[at + i]! - scratch[i]!, scratch[reference.dim + i]! - out[at + reference.dim + i]!);
      }
      px /= perPx;
      if (px > 0) pxOf.set(id, px);
      else pxOf.delete(id);
      widest = Math.max(widest, px);
      return kind;
    },
    dropped(id) {
      if (id === null) {
        pxOf.clear();
        widest = 0;
      } else {
        pxOf.delete(id);
      }
      reference.dropped?.(id);
    },
  };
  return {
    source,
    of: (id: string): number => pxOf.get(id) ?? 0,
    widest: (): number => widest,
  };
}
