import {
  carriedDescendants, poseFrame, sceneCarrySource, scenePoseAdapter, sameValue, type AnyScene, type PoseComposition,
  type RectPose,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { PoolLanes } from './laneBoundaryLayer';
import { titlePose } from './titlePose';
import { regionHeaderOf, regionTitleId } from './trait';
import { regionLayoutView } from './regionLayoutView';
import { unlockedLayoutWrites } from './layoutLocks';

function grow(pose: RectPose, axis: 'x' | 'y', by: number): RectPose {
  return axis === 'y' ? { ...pose, height: pose.height + by } : { ...pose, width: pose.width + by };
}

/** Where everything stands with the lane at `index` of `pool` resized to `size`, as stored: the lane, its title,
 *  the pool and its title, and every later lane with what it holds. The pool's start edge stays where it draws. */
export function laneResizeFrame(scene: AnyScene, pool: PoolLanes, index: number, size: number): Map<string, RectPose> {
  const { axis } = pool;
  const pc = scene.composition as PoseComposition<RectPose>;
  // As the document holds it: mid-drag the scene shows the last preview, which this frame replaces.
  const frame = poseFrame(scenePoseAdapter(scene as never), pc);
  const along = (r: RectPose) => (axis === 'y' ? r.height : r.width);
  const shift = (r: RectPose, by: number): RectPose => (axis === 'y' ? { ...r, y: r.y + by } : { ...r, x: r.x + by });
  const worldOf = (id: string, stored: RectPose): RectPose => {
    const parent = frame.parentWorld(id as NodeId) as RectPose | null;
    return parent === null ? stored : pc.compose(parent, stored);
  };
  const storedUnder = (id: string, w: RectPose, world: RectPose): RectPose | null =>
    pc.decompose(frame.childFrame(id as NodeId, w) as RectPose, world);
  const lane = pool.lanes[index]!;
  const d = size - along(lane.pose);
  const out = new Map<string, RectPose>();
  const placeTitle = (id: string, w: RectPose) => {
    const node = scene.get(id as NodeId);
    const titleId = regionTitleId(scene, id);
    if (node === undefined || titleId === undefined) return;
    const view = regionLayoutView(w, pc);
    if (view === null) return;
    const title = storedUnder(id, w, view.toWorld(titlePose(view.bounds, regionHeaderOf(node))));
    if (title !== null) out.set(titleId, title);
  };
  const poolId = pool.id as NodeId;
  const previous = regionLayoutView(frame.world(poolId) as RectPose, pc);
  const grownWorld = worldOf(pool.id, grow(pool.pose, axis, d));
  const grown = regionLayoutView(grownWorld, pc);
  if (previous === null || grown === null) return out;
  const corner = (view: typeof grown) => view.toWorld({ ...view.bounds, width: 0, height: 0 });
  const before = corner(previous);
  const after = corner(grown);
  const poolWorld = { ...grownWorld, x: grownWorld.x + before.x - after.x, y: grownWorld.y + before.y - after.y };
  const parent = frame.parentWorld(poolId) as RectPose | null;
  const poolStored = parent === null ? poolWorld : pc.decompose(parent, poolWorld);
  const next = regionLayoutView(poolWorld, pc);
  if (poolStored === null || next === null) return out;
  const moveLane = (id: string, edit: (inPool: RectPose) => RectPose): RectPose | null => {
    const inPool = previous.toStrategy(frame.world(id as NodeId) as RectPose);
    const moved = edit(inPool);
    const world = next.toWorld({
      ...moved,
      x: moved.x + next.bounds.x - previous.bounds.x,
      y: moved.y + next.bounds.y - previous.bounds.y,
    });
    return storedUnder(pool.id, poolWorld, world);
  };
  const laneStored = moveLane(lane.id, (r) => grow(r, axis, d));
  if (laneStored === null) return out;
  out.set(lane.id, laneStored);
  placeTitle(lane.id, pc.compose(frame.childFrame(poolId, poolWorld) as RectPose, laneStored));
  out.set(pool.id, poolStored);
  placeTitle(pool.id, poolWorld);
  const laterLanes = scene.layoutOf(pool.id as NodeId) === null ? [] : pool.lanes.slice(index + 1);
  for (const later of laterLanes) {
    const at = moveLane(later.id, (r) => shift(r, d));
    if (at === null) continue;
    out.set(later.id, at);
    const oldWorld = frame.world(later.id as NodeId) as RectPose;
    const newWorld = pc.compose(frame.childFrame(pool.id as NodeId, poolWorld) as RectPose, at);
    const dx = newWorld.x - oldWorld.x;
    const dy = newWorld.y - oldWorld.y;
    const carried = carriedDescendants(sceneCarrySource(scene), later.id as NodeId, (p) => {
      const r = p as RectPose;
      return { ...r, x: r.x + dx, y: r.y + dy };
    });
    for (const [id, p] of carried) out.set(id, p as RectPose);
  }
  return out;
}


/** The direct writes of a resize and the layout writes that settle them. */
export function laneResizeEdit(scene: AnyScene, pool: PoolLanes, index: number, size: number) {
  const poses = new Map<NodeId, RectPose>();
  for (const [id, pose] of laneResizeFrame(scene, pool, index, size)) {
    const key = id as NodeId;
    if (!sameValue(scene.get(key)!.pose, pose)) poses.set(key, pose);
  }
  const settled = unlockedLayoutWrites(scene, { poses });
  return settled === null ? null : { poses, settled };
}
