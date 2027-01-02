import { createPart } from '@weasel-js/registry';
import { createNodeMemoScope, type NodeMemoScope } from 'core/scene/nodeState/nodeMemo';
import { defaultNodeShapes, type NodeShapes } from './nodeShapeRegistry';

const shapeMemoScopes = createPart((_shapes: NodeShapes) => new Map<string, NodeMemoScope>());

export function shapeMemoSlot(slot: string, registry: NodeShapes): string | NodeMemoScope {
  if (registry === defaultNodeShapes) return slot;
  const scopes = shapeMemoScopes(registry);
  let scope = scopes.get(slot);
  if (scope === undefined) {
    scope = createNodeMemoScope();
    scopes.set(slot, scope);
  }
  return scope;
}
