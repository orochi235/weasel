import type { LayoutPassSource } from './layoutPass';
import type { NodeId } from '@weasel-js/routing';

interface ProjectedFields {
  pose?: unknown;
  parent?: NodeId | null;
  children?: readonly NodeId[];
}

/** Read staged node fields consistently, with one node identity per authored node and revision. */
export function projectLayoutSource<TPose>(
  source: LayoutPassSource<TPose>,
  fieldsOf: (id: NodeId) => ProjectedFields | undefined,
  childrenOf = source.childrenOf,
): LayoutPassSource<TPose> {
  const cache = new WeakMap<object, { fields: ProjectedFields; node: object }>();
  const project = <T extends object>(id: NodeId, node: T | undefined): T | undefined => {
    if (node === undefined) return undefined;
    const fields = fieldsOf(id);
    if (fields === undefined) return node;
    const prior = cache.get(node);
    if (prior?.fields === fields) return prior.node as T;
    const projected = { ...node, ...fields };
    cache.set(node, { fields, node: projected });
    return projected;
  };
  return {
    ...source,
    get: (id) => project(id, source.get(id)),
    node: (id) => project(id, source.node?.(id)),
    childrenOf,
  };
}
