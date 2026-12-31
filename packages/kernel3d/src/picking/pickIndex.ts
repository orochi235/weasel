/**
 * The 3D world's pick index: core's reach tree over every node's world box as
 * shown, in three dimensions, updated from the scene's touched-ids feed and
 * built whole again only when the feed cannot say what changed or the world
 * takes a new `bounds` function or a new `scene`. A node whose box the tree refuses
 * (non-finite or inverted) is tested on every pick, the way the scan did; one
 * that occupies nothing is never picked.
 */

import type { NodeId } from '@weasel-js/routing';
import { rectsCross } from '@weasel-js/geom';
import { intersectRayAabb, type Aabb, type Ray } from '@weasel-js/geom/3d';
import {
  BOX_ALL, BOX_NONE, BOX_SOME, createReachTree, drawnAsIn, passesPickGates, scenePickSource, worldPoses,
  type LodState, type ReachSource, type ReachTree,
} from '@weasel-js/core';
import { nodeAsShown } from '@weasel-js/core/engine';
import { enterPosedCube, padBox, rayProbe, sidePlanes } from './pickShapes';
import type { Pose3 } from '../projection/pose3';
import { rectOf, viewProjectionOf, type Viewport3d } from '../projection/project';
import { projectAabbToScreen, type ScreenRect } from '../projection/screen';
import { boxAt, boxIndexable, foldedIn, inWorld, worldBoxes, type Node3d, type World3d } from '../world/world';

/** Whether the asking view draws `layer`. */
type LayerGate = (layer: string) => boolean;

/** Whether a node stops a ray without being answered, as an opaque floor that takes no press does. */
type Blocks = (node: Node3d<never, never>) => boolean;

/**
 * Every query passes over what core's pick walk does before its shape test (`passesPickGates`): a node hidden by its
 * own flag, an ancestor's, or its layer, one not `pickable`, one faded to nothing, one locked, and one on a layer
 * `layerIsPainted`, the asking view's layer gate, says it does not draw. With `lod`, what the asking view drew each
 * node as, one it did not draw is passed over too, and a container it drew as one item is hit by the box of all it holds.
 */
export interface WorldPickIndex {
  /** The nearest node the ray enters no further along it than `maxT`; a tie on
   *  distance goes to the first in render order. With `blocks`, no further than the nearest node it names that the
   *  ray enters and the view shows either, a tie going to the hit. */
  nearestOnRay(
    ray: Ray, excluded: ReadonlySet<NodeId> | null, maxT?: number, layerIsPainted?: LayerGate, lod?: LodState,
    blocks?: Blocks,
  ): NodeId | null;
  /** Every node the ray enters no further along it than `maxT`, back to front: the nearest last, and of a tie on
   *  distance, the first in render order last. `blocks` as for `nearestOnRay`. */
  onRay(
    ray: Ray, excluded: ReadonlySet<NodeId> | null, maxT?: number, layerIsPainted?: LayerGate, lod?: LodState,
    blocks?: Blocks,
  ): NodeId[];
  /** The nodes whose projected box overlaps `rect`, in render order. */
  inScreenRect(vp: Viewport3d, rect: ScreenRect, layerIsPainted?: LayerGate, lod?: LodState): NodeId[];
  /** The world box of a node and everything under it, or null when nothing there occupies any, or a box is not finite. */
  reachOf(id: string): Aabb | null;
}

/** What a query takes from how a view drew the world. */
interface AsDrawn {
  /** Whether the view drew `id` at all, and as itself rather than as part of a container or as one item. */
  itself(id: string): boolean;
  /** Each container it drew as one item, with the box of all it holds. */
  readonly folded: readonly (readonly [id: NodeId, box: Aabb])[];
}

/** The screen box a node covers, or null when it projects to nothing visible. */
export function screenBoxOf<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  id: NodeId,
  viewport: Viewport3d,
): ScreenRect | null {
  const node = world.scene.get(id) as Node3d<TData, TLayer> | undefined;
  const box = node && worldBoxes(world, 'shown')(node);
  const vp = inWorld(world, viewport);
  return box ? projectAabbToScreen(box, viewProjectionOf(vp), rectOf(vp)) : null;
}

/** How near a blocker, relative to the distance, a hit counts as level with it. */
const TIE_SLACK = 1e-9;

/** Every node carries tag bit 0, mask 1: a layer gate is the caller's, applied to each hit. */
const EVERY = 1;

class WorldIndex<TData, TLayer extends string> implements WorldPickIndex {
  /** Each node's exact box as shown, read when the tree last boxed it; the tree's own is padded. */
  private readonly exact = new Map<string, Aabb | null>();
  /** The world pose, read at the same moment, of each node that is the unit cube its pose carries (a mark in a world
   *  with no `bounds`): a ray must enter that cube, not only its box. */
  private readonly cubes = new Map<string, Pose3>();
  readonly tree: ReachTree;
  private rank: { order: readonly unknown[]; of: Map<string, number> } | null = null;

  constructor(private readonly world: World3d<TData, TLayer>) {
    this.tree = createReachTree(this.source());
  }

  private source(): ReachSource {
    const { scene } = this.world;
    const poseOf = worldPoses(scene, 'shown');
    return {
      dim: 3,
      changesSince: (token) => {
        const changed = scene.changesSince(token);
        // The tree boxes every node afresh after this answer.
        if (token === undefined || changed.ids === 'unknown') {
          this.exact.clear();
          this.cubes.clear();
        }
        return changed;
      },
      childrenOf: (id) => (id === null ? scene.roots : scene.get(id as NodeId)?.children ?? []),
      parentOf: (id) => {
        const node = scene.get(id as NodeId);
        if (node === undefined) {
          this.exact.delete(id);
          this.cubes.delete(id);
        }
        return node === undefined ? undefined : node.parent;
      },
      ownBox: (id, out, at) => {
        const stored = scene.get(id as NodeId) as Node3d<TData, TLayer> | undefined;
        const node = stored && nodeAsShown(scene.overrides, stored);
        const pose = node && poseOf(node.id);
        const b = node && pose ? boxAt(this.world, node, pose) : null;
        this.exact.set(id, b);
        if (b !== null && pose && !this.world.bounds && boxIndexable(b)) this.cubes.set(id, pose);
        else this.cubes.delete(id);
        if (b === null) return BOX_NONE;
        if (!boxIndexable(b)) return BOX_ALL;
        out.set(padBox([b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z]), at);
        return BOX_SOME;
      },
      tagsOf: () => EVERY,
    };
  }

  private rankOf(id: string): number {
    const order = this.world.scene.renderOrderNodes();
    if (this.rank?.order !== order) this.rank = { order, of: new Map(order.map((n, i) => [n.id as string, i])) };
    return this.rank.of.get(id) ?? Number.MAX_SAFE_INTEGER;
  }

  /** Whether a pick may answer with `node`, by core's gates, read once per query. */
  private admitsFor(layerIsPainted: LayerGate | undefined): (node: Node3d<TData, TLayer>) => boolean {
    const src = scenePickSource(this.world.scene, layerIsPainted ? { layerIsPainted } : {});
    return (node) => passesPickGates(src, node as never);
  }

  reachOf(id: string): Aabb | null {
    const reach = this.tree.reachOf(id);
    if (reach === null || reach === 'all') return null;
    const pending = [id as NodeId];
    let box: Aabb | null = null;
    while (pending.length > 0) {
      const node = pending.pop()!;
      const own = this.exact.get(node);
      if (own) {
        box = box ? {
          min: {
            x: Math.min(box.min.x, own.min.x),
            y: Math.min(box.min.y, own.min.y),
            z: Math.min(box.min.z, own.min.z),
          },
          max: {
            x: Math.max(box.max.x, own.max.x),
            y: Math.max(box.max.y, own.max.y),
            z: Math.max(box.max.z, own.max.z),
          },
        } : own;
      }
      for (const child of this.world.scene.get(node)?.children ?? []) pending.push(child);
    }
    return box;
  }

  /** How a view that drew `lod` shows the world, or null for one that draws everything as itself. */
  private asDrawn(lod: LodState | undefined): AsDrawn | null {
    if (!lod || lod.size() === 0) return null;
    const drawnAs = drawnAsIn(this.world.scene as never, lod);
    const folded: [NodeId, Aabb][] = [];
    const notItself = new Set<string>();
    for (const [id, rung] of foldedIn(this.world.scene, lod)) {
      notItself.add(id);
      const box = rung === 'none' ? null : this.reachOf(id);
      if (box !== null) folded.push([id, box]);
    }
    return { itself: (id) => !notItself.has(id) && drawnAs(id) !== null, folded };
  }

  /** The containers drawn as one item a pick may answer with. */
  private *foldedHits(
    drawn: AsDrawn | null, excluded: ReadonlySet<NodeId> | null, admits: (node: Node3d<TData, TLayer>) => boolean,
  ): Iterable<readonly [NodeId, Aabb]> {
    for (const entry of drawn?.folded ?? []) {
      const node = this.world.scene.get(entry[0]);
      if (node && !excluded?.has(entry[0]) && admits(node)) yield entry;
    }
  }

  /** Where the ray enters the node `id`, or null when it misses it or a pick may not answer with it. */
  private entry(
    id: string, ray: Ray, excluded: ReadonlySet<NodeId> | null, admits: (node: Node3d<TData, TLayer>) => boolean,
  ): number | null {
    const box = this.exact.get(id);
    const node = this.world.scene.get(id as NodeId);
    if (!box || !node || excluded?.has(id as NodeId) || !admits(node)) return null;
    return this.enters(id, box, ray);
  }

  /** Where the ray enters the shape of `id`, whose exact box is `box`: that box, or the cube its pose carries. */
  private enters(id: string, box: Aabb, ray: Ray): number | null {
    const t = intersectRayAabb(ray, box);
    const cube = t === null ? undefined : this.cubes.get(id);
    return cube ? enterPosedCube(ray, cube) : t;
  }

  /**
   * How far along the ray, at most `maxT`, it enters the nearest node `blocks` names that the view shows: not hidden,
   * on a layer it paints, faded to nothing, or left out of what it drew. Neither `pickable` nor a lock matters, since
   * a blocker is never answered, only seen.
   */
  private blockedAt(
    ray: Ray, excluded: ReadonlySet<NodeId> | null, maxT: number, layerIsPainted: LayerGate | undefined,
    drawn: AsDrawn | null, blocks: Blocks,
  ): number {
    const src = scenePickSource(this.world.scene, layerIsPainted ? { layerIsPainted } : {});
    const stops = (id: string): boolean => {
      const node = this.world.scene.get(id as NodeId);
      return node !== undefined && !excluded?.has(id as NodeId) && blocks(node as never)
        && passesPickGates(src, node as never, true, true);
    };
    let near = maxT;
    for (const [id, box] of drawn?.folded ?? []) {
      const t = stops(id) ? intersectRayAabb(ray, box) : null;
      if (t !== null && t < near) near = t;
    }
    const probe = rayProbe(ray, maxT);
    this.tree.collect({ wanted: EVERY, regions: [{ ray: probe }] }, (id) => {
      const box = this.exact.get(id);
      if (!box || drawn?.itself(id) === false || !stops(id)) return;
      const t = this.enters(id, box, ray);
      if (t === null || t >= near) return;
      near = t;
      if (boxIndexable(box)) probe.tMax = near * (1 + 1e-12) + 1e-12;
    });
    // A hit level with the blocker, to rounding, is a tie, and goes to the hit: a box flush with a floor's top.
    return near === maxT ? maxT : near + TIE_SLACK * (1 + Math.abs(near));
  }

  nearestOnRay(
    ray: Ray, excluded: ReadonlySet<NodeId> | null, maxT = Infinity, layerIsPainted?: LayerGate, lod?: LodState,
    blocks?: Blocks,
  ): NodeId | null {
    const admits = this.admitsFor(layerIsPainted);
    const drawn = this.asDrawn(lod);
    if (blocks) maxT = this.blockedAt(ray, excluded, maxT, layerIsPainted, drawn, blocks);
    const probe = rayProbe(ray, maxT);
    let best: string | null = null;
    let bestRank = Infinity;
    let bestT = Infinity;
    for (const [id, box] of this.foldedHits(drawn, excluded, admits)) {
      const t = intersectRayAabb(ray, box);
      const rank = this.rankOf(id);
      if (t === null || t > maxT || t > bestT || (t === bestT && rank >= bestRank)) continue;
      best = id;
      bestT = t;
      bestRank = rank;
    }
    this.tree.collect({ wanted: EVERY, regions: [{ ray: probe }] }, (id) => {
      const t = drawn?.itself(id) === false ? null : this.entry(id, ray, excluded, admits);
      if (t === null || t > maxT || t > bestT) return;
      const rank = this.rankOf(id);
      if (t < bestT || rank < bestRank) {
        best = id;
        bestT = t;
        bestRank = rank;
        // The tree's slab test rounds differently from intersectRayAabb's.
        if (boxIndexable(this.exact.get(id)!)) probe.tMax = bestT * (1 + 1e-12) + 1e-12;
      }
    });
    return best as NodeId | null;
  }

  onRay(
    ray: Ray, excluded: ReadonlySet<NodeId> | null, maxT = Infinity, layerIsPainted?: LayerGate, lod?: LodState,
    blocks?: Blocks,
  ): NodeId[] {
    const admits = this.admitsFor(layerIsPainted);
    const drawn = this.asDrawn(lod);
    if (blocks) maxT = this.blockedAt(ray, excluded, maxT, layerIsPainted, drawn, blocks);
    const hits: { id: NodeId; t: number; rank: number }[] = [];
    for (const [id, box] of this.foldedHits(drawn, excluded, admits)) {
      const t = intersectRayAabb(ray, box);
      if (t !== null && t <= maxT) hits.push({ id, t, rank: this.rankOf(id) });
    }
    this.tree.collect({ wanted: EVERY, regions: [{ ray: rayProbe(ray, maxT) }] }, (id) => {
      const t = drawn?.itself(id) === false ? null : this.entry(id, ray, excluded, admits);
      if (t !== null && t <= maxT) hits.push({ id: id as NodeId, t, rank: this.rankOf(id) });
    });
    hits.sort((a, b) => b.t - a.t || b.rank - a.rank);
    return hits.map((h) => h.id);
  }

  inScreenRect(viewport: Viewport3d, rect: ScreenRect, layerIsPainted?: LayerGate, lod?: LodState): NodeId[] {
    const vp = inWorld(this.world, viewport);
    const drawn = this.asDrawn(lod);
    const found: string[] = [];
    this.tree.collect({ wanted: EVERY, regions: [{ planes: sidePlanes(vp, rect) }] }, (id) => {
      if (drawn?.itself(id) !== false) found.push(id);
    });
    const m = viewProjectionOf(vp);
    const pane = rectOf(vp);
    const admits = this.admitsFor(layerIsPainted);
    const hits: { id: NodeId; rank: number }[] = [];
    const meet = (id: NodeId, box: Aabb): void => {
      const screen = projectAabbToScreen(box, m, pane);
      if (screen && rectsCross(screen, rect)) hits.push({ id, rank: this.rankOf(id) });
    };
    for (const id of found) {
      const node = this.world.scene.get(id as NodeId);
      const box = this.exact.get(id);
      if (node && box && admits(node)) meet(id as NodeId, box);
    }
    for (const [id, box] of this.foldedHits(drawn, null, admits)) meet(id, box);
    hits.sort((a, b) => a.rank - b.rank);
    return hits.map((h) => h.id);
  }
}

interface Cached<TData, TLayer extends string> {
  bounds: unknown;
  scene: unknown;
  index: WorldIndex<TData, TLayer>;
}

const CACHE = new WeakMap<object, Cached<never, never>>();

/** The index for `world`, current as of this call. */
export function worldPickIndex<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
): WorldPickIndex {
  let hit = CACHE.get(world) as Cached<TData, TLayer> | undefined;
  if (hit === undefined || hit.bounds !== world.bounds || hit.scene !== world.scene) {
    hit = { bounds: world.bounds, scene: world.scene, index: new WorldIndex(world) };
    CACHE.set(world, hit as never);
  }
  hit.index.tree.ensure();
  return hit.index;
}
