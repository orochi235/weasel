/** The 3D world every dep is built from: core's scene with a `Pose3`, the
 *  viewport it is seen through, and how wide each node is. */

import { nodeAsShown, shownLookup, type Scene, type SceneNode } from '@weasel-js/core/engine';
import { DRAWS_SELF, DRAWS_STAND_IN, drawnParts, nodeGates, partsAtRung, worldPoses, type LodState, type PoseReading } from '@weasel-js/core';
import { type NodeId } from '@weasel-js/routing';
import { add, sub, type Aabb, type Vec3 } from '@weasel-js/geom/3d';
import { aabbOfPose, type Pose3 } from '../projection/pose3';
import type { Viewport3d, ViewportSource } from '../projection/project';

/** A 3D scene is core's scene with a `Pose3`. Nothing wraps it. */
export type Scene3d<TData, TLayer extends string> = Scene<TData, TLayer, Pose3>;
/** A node of a `Scene3d`. */
export type Node3d<TData, TLayer extends string> = SceneNode<TData, TLayer, Pose3>;

/**
 * The world box a node occupies, rather than a local box to transform: a
 * sphere's box is the same under every rotation, and no transform of a local
 * box reproduces that — rotate a cube and it widens.
 *
 * The node it is handed carries its world pose: under container composition,
 * or mid-gesture, that is not the pose the scene stores. `null` means the node
 * occupies nothing, so nothing picks it or snaps to it; a container that only
 * groups its children answers that.
 * A side may be infinite, as a floor's are.
 *
 * Omitted, a mark is a unit cube carried by its pose and a group occupies
 * nothing.
 *
 * A function of the node alone; a result that depends on anything else must
 * come with a scene change, or picks go stale.
 */
export type NodeBounds<TData, TLayer extends string> = (
  node: Node3d<TData, TLayer>,
) => Aabb | null;

/** What every 3D dep is built from: the scene, the viewport, and optionally
 *  each node's world box. */
export interface World3d<TData, TLayer extends string> {
  scene: Scene3d<TData, TLayer>;
  viewport: ViewportSource;
  bounds?: NodeBounds<TData, TLayer>;
  /** The axis gestures resolve against, and the one every camera seen through `viewport` orbits about and keeps
   *  upright on screen. Default `+y`. */
  up?: Vec3;
  /** What the surface's view last drew each node as, and within it each `<CanvasView>`'s: `createLodState()`, kept as
   *  long as the world is. `drawnNodes3d` writes it; picks, marquees, and snaps read it. A node it left out takes no
   *  hit and offers no snap. A container drawn as one item takes the picks and marquees that meet its box, but a snap
   *  is offered neither that box nor anything inside it. Absent, everything is drawn in full. */
  lod?: LodState;
}

/** The record of the view `viewId` looks through in `world`. */
export function lodStateOf<TData, TLayer extends string>(
  world: Pick<World3d<TData, TLayer>, 'lod'>, viewId: string | null | undefined,
): LodState | undefined {
  return viewId == null ? world.lod : world.lod?.within?.(viewId);
}

/** Each node the view that drew `lod` left out or drew in place of what it holds, with its rung. One that draws in place
 *  of its children at every rung (`consumesChildren`) is not among them: it was drawn as itself. */
export function* foldedIn<TData, TLayer extends string>(
  scene: Scene3d<TData, TLayer>, lod: LodState,
): Iterable<readonly [id: NodeId, rung: string]> {
  for (const [key, rung] of lod.skipping()) {
    const id = key as NodeId;
    const node = scene.get(id);
    if (rung === 'none' || (node && partsAtRung(drawnParts(node, true), { rung, skip: true }) & DRAWS_STAND_IN)) yield [id, rung];
  }
}

export const DEFAULT_UP: Vec3 = { x: 0, y: 1, z: 0 };

/** `viewport` seen in `world`: its camera turning about the world's up. */
export function inWorld<TData, TLayer extends string>(world: Pick<World3d<TData, TLayer>, 'up'>, viewport: Viewport3d): Viewport3d {
  return { ...viewport, up: world.up ?? DEFAULT_UP };
}

/** The viewport the view `viewId` looks through in `world`, its camera turning about the world's up. */
export function viewportOf<TData, TLayer extends string>(
  world: Pick<World3d<TData, TLayer>, 'viewport' | 'up'>,
  viewId: string | null | undefined,
): Viewport3d {
  return inWorld(world, world.viewport(viewId));
}

// One world-pose reading for 2D and 3D alike: core's, typed by the scene's pose.
export { worldPoseOf, worldPoses } from '@weasel-js/core';

/** The box `node` occupies at the world pose `pose`, or `null` for none. */
export function boxAt<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  node: Node3d<TData, TLayer>,
  pose: Pose3,
): Aabb | null {
  if (world.bounds) return world.bounds(pose === node.pose ? node : { ...node, pose });
  return node.kind === 'group' ? null : aabbOfPose(pose);
}

/** The box `node` is measured by at `pose`: its
 *  own, or for a node that occupies nothing, its origin. */
export function measuredBoxAt<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  node: Node3d<TData, TLayer>,
  pose: Pose3,
): Aabb {
  return boxAt(world, node, pose) ?? pointBox(pose.position);
}

/** A world-box lookup over `world`, to build once per pass and ask per node. */
export function worldBoxes<TData, TLayer extends string>(
  world: World3d<TData, TLayer>,
  reading: PoseReading,
): (node: Node3d<TData, TLayer>) => Aabb | null {
  const poseOf = worldPoses(world.scene, reading);
  if (reading !== 'shown') return (node) => boxAt(world, node, poseOf(node.id));
  const { overrides } = world.scene;
  return (node) => boxAt(world, nodeAsShown(overrides, node), poseOf(node.id));
}

/** Whether a node of `scene`, as it stands, draws itself: not hidden by its own flag, an ancestor's, or its layer, nor
 *  consumed by an ancestor. Build one per pass. */
export function drawsItself<TData, TLayer extends string>(
  scene: Scene3d<TData, TLayer>,
): (node: Node3d<TData, TLayer>) => boolean {
  const shown = shownLookup(scene);
  const gates = nodeGates({ layers: scene.layers, ...shown });
  return (node) => {
    const current = shown.get(node.id);
    return current !== undefined && (gates.parts(current) & DRAWS_SELF) !== 0;
  };
}

/** `ids` and everything under them. */
export function withDescendants<TData, TLayer extends string>(
  scene: Scene3d<TData, TLayer>,
  ids: Iterable<string>,
): Set<string> {
  const out = new Set<string>();
  const queue = [...ids];
  while (queue.length > 0) {
    const id = queue.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    // One at a time: a spread of a wide group's children passes the engine's argument limit.
    for (const child of scene.childrenOf(id as NodeId)) queue.push(child);
  }
  return out;
}

/** Whether a BVH can hold `box`: finite, and no side inverted. */
export function boxIndexable({ min, max }: Aabb): boolean {
  return (
    Number.isFinite(min.x) && Number.isFinite(min.y) && Number.isFinite(min.z) &&
    Number.isFinite(max.x) && Number.isFinite(max.y) && Number.isFinite(max.z) &&
    min.x <= max.x && min.y <= max.y && min.z <= max.z
  );
}

/** A box with no extent at `p`. */
export function pointBox(p: Vec3): Aabb {
  return { min: p, max: p };
}

/** The shown boxes of roots and their descendants that draw themselves. */
export function drawnSubtreeBoxes<TData, TLayer extends string>(
  world: World3d<TData, TLayer>, ids: Iterable<string>, poseOf = worldPoses(world.scene, 'shown'),
): Aabb[] {
  const draws = drawsItself(world.scene);
  const shown = shownLookup(world.scene);
  const boxes: Aabb[] = [];
  for (const id of withDescendants(world.scene, ids)) {
    const node = shown.get(id as NodeId);
    const box = node && draws(node) ? boxAt(world, node, poseOf(node.id)) : null;
    if (box) boxes.push(box);
  }
  return boxes;
}

/** What a level translation casts from at `pose`: the node's box, its drawn descendants, or its origin. */
export function dragBoxAt<TData, TLayer extends string>(
  world: World3d<TData, TLayer>, node: Node3d<TData, TLayer>, pose: Pose3, shownPoses?: (id: NodeId) => Pose3,
): Aabb {
  const own = boxAt(world, node, pose);
  if (own) return own;
  const poseOf = shownPoses ?? worldPoses(world.scene, 'shown');
  const shown = poseOf(node.id);
  const boxes = drawnSubtreeBoxes(world, node.children ?? [], poseOf);
  const box = finiteUnion(boxes, shown.position);
  const shift = sub(pose.position, shown.position);
  return { min: add(box.min, shift), max: add(box.max, shift) };
}
/** The union of `boxes`, finite whatever is unbounded among them: each axis is decided by the boxes bounded along it,
 *  with none by the finite ends there are, and with none of those by `at`. */
export function finiteUnion(boxes: readonly Aabb[], at: Vec3): Aabb {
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
