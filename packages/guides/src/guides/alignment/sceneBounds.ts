import {
  AUTO_POSE_DESCRIPTOR,
  type Bounds,
  drawnAabbOf,
  drawnBoundsScene,
  type NodeId,
  nodeGates,
  type PlaneMap,
  type PoseDescriptor,
  rectFromPlane,
  scenePoseFrame,
  type Scale2,
  unionAabb,
  type AnyScene,
} from '@weasel-js/core';


/** Options shared by the scene readers below. */
export interface SceneBoundsOptions {
  /** How to read a pose's box. Pass the canvas's, so these agree with what it
   *  draws. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<unknown>;
  /** The parallax plane a node's pose is stored in, for a node on a
   *  `parallax` layer (`view.planeOf(layer)`). Its box is carried out to the
   *  camera's world, where `deriveAlignmentGuides` puts its lines. Omit it, or
   *  answer null, for a node already there. */
  planeOf?: (id: NodeId) => PlaneMap | null | undefined;
  /** `false` measures the pose box alone. Default `true`: the box with its
   *  stroke, as the snap sources measure their targets. */
  includeStroke?: boolean;
  /** The camera's scale, which a screen-pixel stroke width is resolved at: on a plane, at the scale the camera
   *  draws that plane at. Default 1. */
  scale?: number | Scale2;
}

/** The world box each id is drawn in, stroke and rotation included, skipping
 *  ids the scene no longer holds. Read through the scene's composition. */
export function worldBoundsOf(
  scene: AnyScene,
  ids: Iterable<NodeId>,
  opts: SceneBoundsOptions = {},
): Bounds[] {
  const frame = scenePoseFrame(scene);
  const drawn = drawnBoundsScene(scene);
  const read = {
    descriptor: opts.poseDescriptor ?? AUTO_POSE_DESCRIPTOR,
    worldPoseOf: (id: NodeId) => frame.world(id),
    includeStroke: opts.includeStroke ?? true,
  };
  const camera = typeof opts.scale === 'object' ? opts.scale : { x: opts.scale ?? 1, y: opts.scale ?? 1 };
  const out: Bounds[] = [];
  for (const id of ids) {
    if (scene.get(id) === undefined) continue;
    const plane = opts.planeOf?.(id);
    const scale = plane ? { x: camera.x / plane.scale.x, y: camera.y / plane.scale.y } : opts.scale;
    const box = drawnAabbOf(drawn, id, frame.world(id), { ...read, ...(scale !== undefined ? { scale } : {}) });
    out.push(plane ? rectFromPlane(plane, box) : box);
  }
  return out;
}

/** The union of `ids`' world boxes, or null when none is in the scene. */
export function worldUnionOf(
  scene: AnyScene,
  ids: Iterable<NodeId>,
  opts: SceneBoundsOptions = {},
): Bounds | null {
  const boxes = worldBoundsOf(scene, ids, opts);
  return boxes.length === 0 ? null : unionAabb(boxes);
}

/** Every node sharing a parent with one of `ids`, outside the set, the
 *  subtrees it moves, and the containers holding any of it, and not hidden
 *  (`nodeGates`). */
export function siblingIds(scene: AnyScene, ids: readonly NodeId[]): NodeId[] {
  const moving = withDescendants(scene, ids);
  const gates = nodeGates(scene);
  const parents = new Set<NodeId | null>();
  for (const id of ids) {
    const node = scene.get(id);
    if (node !== undefined) parents.add(node.parent);
  }
  // A selection spanning nesting levels has a member inside another's sibling, whose box moves with it.
  for (const parent of parents) {
    for (let at = parent; at !== null && !moving.has(at); at = scene.get(at)?.parent ?? null) moving.add(at);
  }
  const siblings: NodeId[] = [];
  for (const parent of parents) {
    for (const id of parent === null ? scene.roots : scene.childrenOf(parent)) {
      const node = scene.get(id);
      if (moving.has(id) || node === undefined || gates.hidden(id)) continue;
      siblings.push(id);
    }
  }
  return siblings;
}

function withDescendants(scene: AnyScene, ids: readonly NodeId[]): Set<NodeId> {
  const out = new Set<NodeId>();
  const stack = [...ids];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    if (scene.get(id) !== undefined) stack.push(...scene.childrenOf(id));
  }
  return out;
}

/**
 * The world boxes of `ids`' siblings ({@link siblingIds}). What an
 * equal-spacing snap measures gaps between while `ids` move.
 */
export function siblingBounds(
  scene: AnyScene,
  ids: readonly NodeId[],
  opts: SceneBoundsOptions = {},
): Bounds[] {
  return worldBoundsOf(scene, siblingIds(scene, ids), opts);
}
