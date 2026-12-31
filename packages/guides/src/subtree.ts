import type { AnyScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';

/** `ids` and every node under them. An id the scene no longer holds is kept but not descended into. Children are
 *  pushed one at a time: a container can hold more children than a call can take as arguments. */
export function subtreeOf(scene: AnyScene, ids: readonly NodeId[]): Set<NodeId> {
  const out = new Set<NodeId>();
  const stack = [...ids];
  while (stack.length > 0) {
    const id = stack.pop()!;
    if (out.has(id)) continue;
    out.add(id);
    if (scene.get(id) === undefined) continue;
    for (const child of scene.childrenOf(id)) stack.push(child);
  }
  return out;
}
