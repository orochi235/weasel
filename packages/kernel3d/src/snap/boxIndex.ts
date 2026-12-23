/** The world boxes a snap source reads, as the document holds them, narrowed
 *  by a BVH to the ones a query can reach. Keyed on the scene, its version and
 *  the world's `bounds`: `NodeBounds` is a function of the node alone, and a
 *  move's overrides leave the version alone, so one index serves every frame
 *  of a drag. The first query at a new key scans and records it; the second
 *  builds; both give the same answer. A node that occupies nothing, or that is not drawn, is no target. */

import type { NodeId } from '@weasel-js/routing';
import type { Aabb } from '@weasel-js/geom/3d';
import { createBvh, createSettledCache, type BoxN, type Bvh, type SettledCache } from '@weasel-js/geom/nd';
import { createPart } from '@weasel-js/registry';
import { DRAWS_SELF, nodeGates } from '@weasel-js/core';
import { boxIndexable, withDescendants, worldBoxes, type Node3d, type World3d } from '../world';

interface Built {
  ids: readonly NodeId[];
  boxes: readonly (Aabb | null)[];
  tree: Bvh<number>;
  /** Boxes the tree refuses (non-finite or inverted), read by every query. */
  always: readonly number[];
}

const cacheOf = createPart((_world: object): SettledCache<Built> => createSettledCache());

let builds = 0;

/** How many box indexes have been built, for tests that pin when one rebuilds. */
export function snapBoxIndexBuildCount(): number {
  return builds;
}

function nodesOf<TData, TLayer extends string>(world: World3d<TData, TLayer>): readonly Node3d<TData, TLayer>[] {
  return world.scene.renderOrderNodes() as readonly Node3d<TData, TLayer>[];
}

/** Each node's world box, `null` for one that occupies nothing or does not draw itself: hidden by its own flag, an
 *  ancestor's, or its layer, or consumed by an ancestor. */
function boxesOf<TData, TLayer extends string>(world: World3d<TData, TLayer>): (node: Node3d<TData, TLayer>) => Aabb | null {
  const gates = nodeGates(world.scene);
  const boxOf = worldBoxes(world, 'document');
  return (node) => ((gates.parts(node) & DRAWS_SELF) === 0 ? null : boxOf(node));
}

function build<TData, TLayer extends string>(world: World3d<TData, TLayer>): Built {
  builds++;
  const nodes = nodesOf(world);
  const boxes = nodes.map(boxesOf(world));
  const entries: [number, number[]][] = [];
  const always: number[] = [];
  boxes.forEach((box, i) => {
    if (box === null) return;
    const { min, max } = box;
    if (boxIndexable(box)) entries.push([i, [min.x, min.y, min.z, max.x, max.y, max.z]]);
    else always.push(i);
  });
  return { ids: nodes.map((n) => n.id), boxes, tree: createBvh<number>(3, entries), always };
}

function current<TData, TLayer extends string>(world: World3d<TData, TLayer>): Built | null {
  return cacheOf(world).read([world.scene, world.scene.getVersion(), world.bounds], () => build(world));
}

interface Excluded {
  scene: unknown;
  version: number;
  /** What `exclude` held when `ids` was worked out: a host may refill the array it passes. */
  of: readonly string[];
  ids: ReadonlySet<string>;
}

const excludedSets = createPart((_exclude: readonly string[]): Excluded => ({ scene: null, version: -1, of: [], ids: new Set() }));

/** `exclude` and everything under it, kept while the scene stands and a gesture hands the same list each frame: what a
 *  view drew folded can be most of the scene. */
function excludedOf<TData, TLayer extends string>(world: World3d<TData, TLayer>, exclude: readonly string[]): ReadonlySet<string> {
  const held = excludedSets(exclude);
  const version = world.scene.getVersion();
  const same = held.of.length === exclude.length && held.of.every((id, i) => id === exclude[i]);
  if (!same || held.scene !== world.scene || held.version !== version) {
    held.scene = world.scene;
    held.version = version;
    held.of = exclude.slice();
    held.ids = withDescendants(world.scene, exclude);
  }
  return held.ids;
}

/** Whether `box` meets the query box `q` (`[minX, minY, minZ, maxX, maxY, maxZ]`), touching included, as the
 *  index's own box query reads it. */
function meets({ min, max }: Aabb, q: BoxN): boolean {
  return (
    min.x <= q[3] && max.x >= q[0] && min.y <= q[4] && max.y >= q[1] && min.z <= q[5] && max.z >= q[2]
  );
}

/**
 * The world box of each node that draws, in render order, leaving out `exclude` and
 * everything under it, which a move of `exclude` carries along, and every
 * box that meets none of the boxes in `near`
 * (`[minX, minY, minZ, maxX, maxY, maxZ]`, rounded outward). A box the index
 * cannot hold (not finite, or inverted) is always kept, and with a NaN in
 * `near`, which no box can be tested against, every box is.
 */
export function snapBoxes<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  exclude: readonly string[],
  near: readonly BoxN[],
): Aabb[] {
  const excluded = excludedOf(world, exclude);
  const testable = near.every((b) => Array.prototype.every.call(b, (v: number) => !Number.isNaN(v)));
  const index = testable ? current(world) : null;
  if (index === null) {
    const boxOf = boxesOf(world);
    const out: Aabb[] = [];
    for (const node of nodesOf(world)) {
      const box = excluded.has(node.id) ? null : boxOf(node);
      if (box && (!testable || !boxIndexable(box) || near.some((q) => meets(box, q)))) out.push(box);
    }
    return out;
  }
  const found = new Set<number>(index.always);
  for (const box of near) index.tree.queryBox(box, (i) => { found.add(i); });
  const out: Aabb[] = [];
  for (const i of [...found].sort((a, b) => a - b)) {
    if (!excluded.has(index.ids[i]!)) out.push(index.boxes[i]!);
  }
  return out;
}
