/** What a value op's write replaces, and whether that is already what it writes. */
export interface Prior<T> {
  /** The node's value where the adapter's `getNode` reads one and it differs
   *  from the stated `from`, which it supersedes; `from` otherwise. */
  prior: T;
  /** Whether node `id` already holds `to`. An op reports that as a no-op, so
   *  history records no entry for a write that changed nothing: a scene
   *  adapter's write records nothing then, and an op that caused no kit op is
   *  otherwise kept as one that wrote outside the scene. */
  held: boolean;
}

/**
 * What writing `to` over node `id` replaces, read through the adapter's
 * `getNode` where it has one: a stated `from` can be stale. Where the adapter
 * has no `getNode`, `from` stands in, compared by the same `same`. A node
 * `getNode` does not find holds nothing.
 */
export function priorFor<T>(
  adapter: unknown, id: string, from: T, to: T,
  read: (node: Record<string, unknown>) => T, same: (a: T, b: T) => boolean,
): Prior<T> {
  const getNode = (adapter as { getNode?: (id: string) => unknown } | null | undefined)?.getNode;
  if (typeof getNode !== 'function') return { prior: from, held: same(from, to) };
  const node = getNode.call(adapter, id);
  if (typeof node !== 'object' || node === null) return { prior: from, held: false };
  const live = read(node as Record<string, unknown>);
  return { prior: same(live, from) ? from : live, held: same(live, to) };
}
