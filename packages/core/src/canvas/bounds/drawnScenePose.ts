import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import { drawnPoseOf } from 'core/scene/poseWrites/outputGrid';
import type { Node, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { paintedPoseWithLookup } from '../nodeDraw/derivedPath';

export function drawnScenePoseOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
  nodeAt?: (id: NodeId) => Node<TData, TLayer, TPose> | undefined,
): (node: Node<TData, TLayer, TPose>) => TPose {
  const painted = paintedPoseWithLookup(scene, toPose, nodeAt);
  const drawnAt = drawnPoseOf(scene);
  return drawnAt === undefined ? painted : (node) => drawnAt(nodeAsShown(scene.overrides, node), painted(node));
}
