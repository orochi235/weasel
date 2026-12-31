import { ownClipOf, sceneDerivedPathOf, type AddNodeSpec, type AnyScene, type SceneNode } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { boundsOfPath, transformPath, translatePath, type Affine, type Path, type Point } from '@weasel-js/geom';
import { deepEqual } from '@weasel-js/registry';
import { carryPose, isBox } from './carry';
import { localPoseUnder } from './frames';

type SourceNode = SceneNode<unknown, string, unknown>;
type Instance = Omit<AddNodeSpec<unknown, string, unknown>, 'parent' | 'id'>;

export function hasClip(node: SourceNode): boolean {
  return node.clip !== undefined || node.clipFromPose !== undefined;
}

export function unshown<P extends { x: number; y: number }>(pose: P, shift: Point): P {
  return shift.x === 0 && shift.y === 0 ? pose : { ...pose, x: pose.x - shift.x, y: pose.y - shift.y };
}

function storedClip(layer: string, path: Path, shift: Point): Instance {
  const { x, y, width, height } = boundsOfPath(path);
  return {
    kind: 'group', layer, clip: 'outline', pickable: false,
    pose: unshown({ x, y, width, height }, shift),
    data: { path: translatePath(path, -x, -y) },
  };
}

/** A clip factory's result is already in world space, including any frame the factory chose to apply. */
export function carriedClip(node: SourceNode, shown: unknown, m: Affine, shift: Point, keepFactory = true): Instance | null {
  const clip = node.clipFromPose?.(shown);
  if (clip == null) return null;
  const path = transformPath(clip, m, { expandCorners: true });
  const at = isBox(shown) ? carryPose(shown, m) : null;
  if (keepFactory && at && deepEqual(node.clipFromPose?.(at), path)) {
    return { kind: 'group', layer: node.layer, pose: unshown(at, shift), data: {}, clipFromPose: node.clipFromPose };
  }
  return storedClip(node.layer, path, shift);
}

function outlineOf(scene: AnyScene, node: SourceNode, shown: unknown): Path | null {
  return ownClipOf(node, shown, () => sceneDerivedPathOf(scene)(node));
}

function declaredClip(node: SourceNode, world: unknown): Instance {
  const path = (node.data as { path?: unknown } | null)?.path;
  return {
    kind: 'group', layer: node.layer, pose: world, data: path === undefined ? {} : { path },
    ...(node.clip !== undefined ? { clip: node.clip } : {}),
    ...(node.clipFromPose ? { clipFromPose: node.clipFromPose } : {}),
  };
}

export function originalInstance(scene: AnyScene, node: SourceNode, shown: unknown, world: unknown): Instance | null {
  if (node.kind === 'group' || node.clipFromPose) return declaredClip(node, world);
  const path = outlineOf(scene, node, shown);
  const shift = isBox(shown) && isBox(world) ? { x: shown.x - world.x, y: shown.y - world.y } : { x: 0, y: 0 };
  return path === null ? null : storedClip(node.layer, path, shift);
}

export function copiedInstance(scene: AnyScene, node: SourceNode, shown: unknown, m: Affine, shift: Point): Instance | null {
  if (node.clipFromPose) return carriedClip(node, shown, m, shift);
  if (node.kind === 'mark') {
    const path = outlineOf(scene, node, shown);
    return path === null ? null : storedClip(node.layer, transformPath(path, m, { expandCorners: true }), shift);
  }
  return isBox(shown) ? declaredClip(node, unshown(carryPose(shown, m), shift)) : null;
}

export function addInstance(scene: AnyScene, parent: NodeId, instance: Instance | null): NodeId {
  if (instance === null) return parent;
  const pose = localPoseUnder(scene, instance.pose, parent);
  if (pose === null) throw new Error(`bakeSymmetry: "${parent}" would hold a clip in a singular frame`);
  return scene.add({ ...instance, parent, pose });
}
