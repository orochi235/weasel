/** The world boxes a snap source reads, as the document holds them, narrowed
 *  by a BVH to the ones a query can reach. Keyed on the scene's version and
 *  the world's `bounds`: `NodeBounds` is a function of the node alone, and a
 *  move's overrides leave the version alone, so one index serves every frame
 *  of a drag. The first query at a new key scans and records it; the second
 *  builds; both give the same answer. A node that occupies nothing is no target. */

import type { NodeId } from '@weasel-js/routing';
import type { Aabb } from '@weasel-js/geom/3d';
import { createBvh, createSettledCache, type BoxN, type Bvh, type SettledCache } from '@weasel-js/geom/nd';
import { createPart } from '@weasel-js/registry';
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

function build<TData, TLayer extends string>(world: World3d<TData, TLayer>): Built {
  builds++;
  const nodes = nodesOf(world);
  const boxes = nodes.map(worldBoxes(world, 'document'));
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
  return cacheOf(world).read([world.scene.getVersion(), world.bounds], () => build(world));
}

/** Grows a box by a relative epsilon, so rounding between the tree's tests
 *  and the exact ones only ever adds candidates. */
export function padQuery(box: number[]): number[] {
  let m = 0;
  for (const v of box) if (Number.isFinite(v)) m = Math.max(m, Math.abs(v));
  const e = 1e-9 * (1 + m);
  return [box[0]! - e, box[1]! - e, box[2]! - e, box[3]! + e, box[4]! + e, box[5]! + e];
}

/** Whether `box` meets the query box `q` (`[minX, minY, minZ, maxX, maxY, maxZ]`), touching included, as the
 *  index's own box query reads it. */
function meets({ min, max }: Aabb, q: BoxN): boolean {
  return (
    min.x <= q[3]! && max.x >= q[0]! && min.y <= q[4]! && max.y >= q[1]! && min.z <= q[5]! && max.z >= q[2]!
  );
}

/**
 * Each node's world box, in render order, leaving out `exclude` and
 * everything under it, which a move of `exclude` carries along, and every
 * box that meets none of the boxes in `near`
 * (`[minX, minY, minZ, maxX, maxY, maxZ]`, already padded). A box the index
 * cannot hold (not finite, or inverted) is always kept, and with a NaN in
 * `near`, which no box can be tested against, every box is.
 */
export function snapBoxes<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  exclude: readonly string[],
  near: readonly BoxN[],
): Aabb[] {
  const excluded = withDescendants(world.scene, exclude);
  const testable = near.every((b) => Array.prototype.every.call(b, (v: number) => !Number.isNaN(v)));
  const index = testable ? current(world) : null;
  if (index === null) {
    const boxOf = worldBoxes(world, 'document');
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
