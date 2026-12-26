import { nodeAsShown, type SnapProbeAt } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/routing';
import { add, dot, scale, type Aabb, type Vec3 } from '@weasel-js/geom/3d';
import { boxAt, drawsItself, measuredBoxAt, withDescendants, worldPoses, type Node3d, type World3d } from '../world';

/** What a 3D move drags, at press. */
export interface Subject3d {
  /** Around the world boxes of what draws of the subject and everything under
   *  it, which moves with it, by {@link finiteUnion}. */
  box: Aabb;
  /** The node whose `translate` the session answers for exactly: the first
   *  of the subject still in the scene, which is the move's lead, so every
   *  other root follows it onto what it snapped to. */
  anchor: { box: Aabb; height: number; position: Vec3 };
}

export function subjectOf<TData, TLayer extends string>(
  world: World3d<TData, TLayer>, ids: readonly string[], up: Vec3,
): Subject3d | null {
  const { scene } = world;
  const poseOf = worldPoses(scene, 'shown');
  const nodeOf = (id: string) => {
    const node = scene.get(id as NodeId) as Node3d<TData, TLayer> | undefined;
    return node && nodeAsShown(scene.overrides, node);
  };
  const lead = ids.find((id) => nodeOf(id) !== undefined);
  if (lead === undefined) return null;
  const leadPose = poseOf(lead as NodeId);
  const anchor = {
    box: measuredBoxAt(world, nodeOf(lead)!, leadPose),
    height: dot(up, leadPose.position),
    position: leadPose.position,
  };
  const draws = drawsItself(scene);
  const boxes: Aabb[] = [];
  for (const id of withDescendants(scene, ids)) {
    const node = nodeOf(id);
    const box = node && draws(node) ? boxAt(world, node, poseOf(node.id)) : null;
    if (box) boxes.push(box);
  }
  return { box: finiteUnion(boxes.length > 0 ? boxes : [anchor.box], leadPose.position), anchor };
}

/** The union of `boxes`, finite whatever is unbounded among them: each axis is decided by the boxes bounded along it,
 *  with none by the finite ends there are, and with none of those by `at`. */
function finiteUnion(boxes: readonly Aabb[], at: Vec3): Aabb {
  const min = { ...at };
  const max = { ...at };
  for (const axis of ['x', 'y', 'z'] as const) {
    const bounded = boxes.filter((b) => Number.isFinite(b.min[axis]) && Number.isFinite(b.max[axis]));
    const lows = bounded.length > 0 ? bounded.map((b) => b.min[axis]) : finiteEnds(boxes, axis);
    if (lows.length === 0) continue;
    const highs = bounded.length > 0 ? bounded.map((b) => b.max[axis]) : lows;
    min[axis] = lows.reduce((m, v) => Math.min(m, v));
    max[axis] = highs.reduce((m, v) => Math.max(m, v));
  }
  return { min, max };
}

function finiteEnds(boxes: readonly Aabb[], axis: 'x' | 'y' | 'z'): number[] {
  return boxes.flatMap((b) => [b.min[axis], b.max[axis]]).filter(Number.isFinite);
}

/** Corner `i` of `box`: bit 1 picks max x, bit 2 max y, bit 4 max z. */
export function boxCorner(box: Aabb, i: number): Vec3 {
  return {
    x: i & 1 ? box.max.x : box.min.x,
    y: i & 2 ? box.max.y : box.min.y,
    z: i & 4 ? box.max.z : box.min.z,
  };
}

/** A move's probes: the box's 8 corners and center as its geometry, and its
 *  min, center and max as its box. */
export function boxProbes(box: Aabb): SnapProbeAt<Vec3>[] {
  const center = scale(add(box.min, box.max), 0.5);
  const out: SnapProbeAt<Vec3>[] = [];
  for (let i = 0; i < 8; i++) {
    out.push({ id: `corner:${i}`, at: boxCorner(box, i), role: 'geometry' });
  }
  out.push(
    { id: 'center', at: center, role: 'geometry' },
    { id: 'box.min', at: box.min, role: 'box' },
    { id: 'box.center', at: center, role: 'box' },
    { id: 'box.max', at: box.max, role: 'box' },
  );
  return out;
}
