import {
  previewLayoutEdit, reachesLocked, samePoseValue, type AnyScene, type LayoutPreviewEdit,
} from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { boxFrameOf } from '@weasel-js/geom';

function locksPose(scene: AnyScene, id: NodeId, pose: unknown): boolean {
  const node = scene.get(id);
  if (node === undefined || samePoseValue(node.pose, pose)) return false;
  if (scene.isLocked(id)) return true;
  if (scene.childrenOf(id).length === 0) return false;
  return !samePoseValue(boxFrameOf(node.pose), boxFrameOf(pose)) && reachesLocked(scene, [id]);
}

/** Layout writes for an edit, or null when a layout refuses or either set of writes would touch a lock. */
export function unlockedLayoutWrites(scene: AnyScene, edit: LayoutPreviewEdit): ReadonlyMap<NodeId, unknown> | null {
  for (const [id, pose] of edit.poses ?? []) if (locksPose(scene, id, pose)) return null;
  const writes = previewLayoutEdit(scene, edit);
  if (writes === null) return null;
  for (const [id, pose] of writes) if (locksPose(scene, id, pose)) return null;
  return writes;
}

export function layoutEditBlocked(scene: AnyScene, edit: LayoutPreviewEdit): boolean {
  return unlockedLayoutWrites(scene, edit) === null;
}
