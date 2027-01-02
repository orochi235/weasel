import { carryBoxPath } from 'core/scene/derived/depFrame';
import { effectivePose } from 'core/scene/posing/effectivePose';
import type { Node, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { scenePaintedPoseOf, sceneDepLookupAt, resolveDerivedPath, withoutInheritedFrame } from '../nodeDraw/derivedPath';
import { composesFrames } from 'core/scene/posing/composeFrame';
import type { WiredSceneSlot } from '../sceneSlot/buildSceneLayer';
import type { GhostNode } from './ghostTree';

export function ghostPathReader<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  slot: WiredSceneSlot<Node<TData, TLayer, TPose>, TPose>,
  roots: readonly GhostNode<Node<TData, TLayer, TPose>, TPose>[],
) {
  type N = Node<TData, TLayer, TPose>;
  type G = GhostNode<N, TPose>;
  const entries = new Map<NodeId, G & { childIds: readonly NodeId[] }>();
  const visit = (ghost: G) => {
    const overridePath = ghost.path === undefined ? scene.overrides.read(ghost.node.id)?.path : undefined;
    const entry = overridePath === undefined ? ghost : {
      ...ghost, path: overridePath, pathPose: effectivePose(scene, ghost.node),
    };
    entries.set(ghost.node.id, { ...entry, childIds: ghost.children.map((child) => child.node.id) });
    for (const child of ghost.children) visit(child);
  };
  for (const root of roots) visit(root);
  const toPose = slot.sourceToPose ?? slot.toPose;
  const { lookup, slot: memo } = sceneDepLookupAt(scene, scenePaintedPoseOf(scene, toPose), (id) => {
    const found = entries.get(id);
    return found && { node: found.node, pose: found.pose, children: found.childIds, path: found.path, pathPose: found.pathPose };
  }, toPose);
  const childrenOf = (id: NodeId) => entries.get(id)?.childIds ?? scene.childrenOf(id);
  const framed = composesFrames(scene.composition);
  return (node: N, pose: TPose) => {
    const entry = entries.get(node.id);
    if (entry?.path) return carryBoxPath(entry.path, entry.pathPose, pose);
    const path = resolveDerivedPath(node, lookup, childrenOf, memo, scene);
    return path && framed ? withoutInheritedFrame(path, pose, node.pose) : path;
  };
}
