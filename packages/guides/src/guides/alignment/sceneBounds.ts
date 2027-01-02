import {
  AUTO_POSE_DESCRIPTOR, contentBoxes, DRAWS_CHILDREN, DRAWS_SELF, drawnAabbOf, drawnBoundsScene, nodeGates,
  type PlaneMap, type PoseDescriptor, rectFromPlane, scenePoseFrame, unionAabb, type AnyScene,
} from '@weasel-js/core';
import type { FramedRect as Bounds, Scale2 } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { subtreeOf } from '../../subtree';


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
  /** `false` measures the pose or computed path without ink. Default `true`: the box with its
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
  const mixedBounds = opts.planeOf && read.includeStroke ? mixedPlaneBounds(scene, drawn, read, camera, opts.planeOf) : null;
  const out: Bounds[] = [];
  for (const id of ids) {
    if (scene.get(id) === undefined) continue;
    const plane = opts.planeOf?.(id);
    const mixed = mixedBounds?.(id, plane ?? null);
    if (mixed) {
      out.push(mixed);
      continue;
    }
    const scale = scaleOn(camera, plane);
    const box = drawnAabbOf(drawn, id, frame.world(id), { ...read, scale });
    out.push(plane ? rectFromPlane(plane, box) : box);
  }
  return out;
}

function scaleOn(camera: Scale2, plane: PlaneMap | null | undefined): Scale2 {
  return plane ? { x: camera.x / plane.scale.x, y: camera.y / plane.scale.y } : camera;
}

function samePlane(a: PlaneMap | null, b: PlaneMap | null): boolean {
  return a === b || (a !== null && b !== null && a.scale.x === b.scale.x && a.scale.y === b.scale.y &&
    a.offset.x === b.offset.x && a.offset.y === b.offset.y);
}

function mixedPlaneBounds(
  scene: AnyScene,
  drawn: ReturnType<typeof drawnBoundsScene>,
  read: { descriptor: PoseDescriptor<unknown>; worldPoseOf: (id: NodeId) => unknown },
  camera: Scale2,
  planeOf: NonNullable<SceneBoundsOptions['planeOf']>,
): (id: NodeId, plane: PlaneMap | null) => Bounds | null {
  const gates = nodeGates(scene);
  const readers = new Map<string, ReturnType<typeof contentBoxes>>();
  return (id, rootPlane) => {
    if (scene.childrenOf(id).length === 0) return null;
    const parts: { id: NodeId; plane: PlaneMap | null }[] = [];
    let mixed = false;
    const collect = (child: NodeId, plane: PlaneMap | null): void => {
      const flags = gates.parts(child);
      if ((flags & DRAWS_SELF) !== 0) {
        mixed ||= !samePlane(plane, rootPlane);
        parts.push({ id: child, plane });
      }
      if ((flags & DRAWS_CHILDREN) !== 0) {
        for (const member of scene.childrenOf(child)) collect(member, planeOf(member) ?? null);
      }
    };
    collect(id, rootPlane);
    if (!mixed) return null;
    const boxes: Bounds[] = [];
    for (const part of parts) {
      const scale = scaleOn(camera, part.plane);
      const key = `${scale.x},${scale.y}`;
      let reader = readers.get(key);
      if (!reader) {
        reader = contentBoxes(drawn, read.worldPoseOf, { descriptor: read.descriptor, scale });
        readers.set(key, reader);
      }
      const box = reader.ownBoxOf(part.id, true);
      if (box) boxes.push(part.plane ? rectFromPlane(part.plane, box) : box);
    }
    return unionAabb(boxes);
  };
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
  const moving = subtreeOf(scene, ids);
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
