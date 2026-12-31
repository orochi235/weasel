/**
 * A live node's one child list for its whole life: what `childrenOf` hands out
 * before the node has a child is the array its first child goes into, so a
 * view held from then shows it. `children` itself stays absent until then.
 */
import type { NodeId } from '@weasel-js/routing';

const waiting = new WeakMap<object, NodeId[]>();

/** `node`'s child list, or the empty one remembered for it. */
export function childListOf(node: { readonly children?: readonly NodeId[] }): readonly NodeId[] {
  if (node.children !== undefined) return node.children;
  let list = waiting.get(node);
  if (list === undefined) {
    list = [];
    waiting.set(node, list);
  }
  return list;
}

/** `node`'s child list to write into: the one a read already handed out, if any. */
export function adoptChildList(node: { children?: NodeId[] }): NodeId[] {
  if (node.children !== undefined) return node.children;
  const list = waiting.get(node) ?? [];
  waiting.delete(node);
  node.children = list;
  return list;
}
