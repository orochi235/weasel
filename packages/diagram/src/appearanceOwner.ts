import type { AnyScene, NodeId } from '@weasel-js/core';

interface OwnedNode {
  parent: string | null;
  dependsOn?: readonly string[] | 'children';
}

export function ownerOf(node: OwnedNode): string | null {
  const deps = node.dependsOn;
  return Array.isArray(deps) && deps.length === 1 ? deps[0]! : node.parent;
}

export function appearanceLocked(scene: AnyScene, node: OwnedNode & { id: string }): boolean {
  const owner = ownerOf(node);
  return scene.isLocked(node.id as NodeId) || (owner !== null && scene.isLocked(owner as NodeId));
}
