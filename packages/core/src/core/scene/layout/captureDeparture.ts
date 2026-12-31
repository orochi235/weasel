import { appendAll } from '@weasel-js/registry';
import { RestoreAppliedNodes } from '../undoRecording/appliedLog';
import type { MutableNode } from '../nodeTypes';
import type { SceneEditsEnv } from '../store/sceneEdits';
import type { NodeId } from '@weasel-js/routing';

export function captureDeparture<TData, TLayer extends string, TPose>(
  env: Pick<SceneEditsEnv<TData, TLayer, TPose>, 'state' | 'store' | 'locks' | 'invalidateOrder'>,
  departing: readonly { id: NodeId }[],
  detached: readonly { id: NodeId }[],
): RestoreAppliedNodes | undefined {
  const { nodes } = env.state;
  const { siblingsOf, dependents, trackChildDerived, invalidateChildDerivedFrom, invalidateDependentsOf } = env.store;
  const held: MutableNode<TData, TLayer, TPose>[] = [];
  for (const { id } of departing) {
    const node = nodes.get(id);
    if (!node) return undefined;
    held.push(node);
  }
  const lists = new Map<NodeId | null, NodeId[]>();
  for (const { id } of detached) {
    const node = nodes.get(id);
    if (!node) return undefined;
    if (!lists.has(node.parent)) lists.set(node.parent, [...siblingsOf(node.parent)]);
  }
  return new RestoreAppliedNodes(() => {
    for (const node of held) {
      nodes.set(node.id, node);
      env.locks.noteWritten(node);
      dependents.add(node.id, node.dependsOn === 'children' ? [] : node.dependsOn ?? []);
      trackChildDerived(node.id, node.dependsOn);
    }
    for (const [parent, before] of lists) {
      const siblings = siblingsOf(parent);
      siblings.length = 0;
      appendAll(siblings, before);
    }
    env.invalidateOrder();
    for (const parent of lists.keys()) invalidateChildDerivedFrom(parent);
    invalidateDependentsOf(departing.map(({ id }) => id));
  });
}
