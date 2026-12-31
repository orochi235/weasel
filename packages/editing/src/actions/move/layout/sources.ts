import type { NodeId } from '@weasel-js/routing';

/** Dragged ids grouped by the container they are leaving, skipping any that
 *  stay put (`exclude` is the destination) or that had no container. */
export function groupBySourceContainer(
  dragged: ReadonlyArray<{ id: NodeId; sourceContainerId: string | null }>,
  exclude: string | null,
): Map<string, Set<NodeId>> {
  const out = new Map<string, Set<NodeId>>();
  for (const d of dragged) {
    const src = d.sourceContainerId;
    if (!src || src === exclude) continue;
    let set = out.get(src);
    if (!set) { set = new Set<NodeId>(); out.set(src, set); }
    set.add(d.id);
  }
  return out;
}
