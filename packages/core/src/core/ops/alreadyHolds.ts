/** Node `id` as the adapter's `getNode` reads it: `undefined` where the
 *  adapter has no `getNode`, `null` where it finds no node. */
function liveNode(adapter: unknown, id: string): Record<string, unknown> | null | undefined {
  const getNode = (adapter as { getNode?: (id: string) => unknown } | null | undefined)?.getNode;
  if (typeof getNode !== 'function') return undefined;
  const node = getNode.call(adapter, id);
  return typeof node === 'object' && node !== null ? node as Record<string, unknown> : null;
}

/**
 * Whether node `id` already holds what an op is about to write, read through
 * the adapter's `getNode` where it has one. An op reports that as a no-op, so
 * history records no entry for a write that changed nothing: a scene adapter's
 * write records nothing then, and an op that caused no kit op is otherwise
 * kept as one that wrote outside the scene. `null` when the adapter has no
 * `getNode` to read the node through: the op then compares its stated `from`
 * with `to`, by the same equality.
 */
export function alreadyHolds(adapter: unknown, id: string, holds: (node: Record<string, unknown>) => boolean): boolean | null {
  const node = liveNode(adapter, id);
  if (node === undefined) return null;
  return node !== null && holds(node);
}

/** What a value op writing `to` over node `id` finds there. */
export interface Prior<T> {
  /** Whether the node already holds `to`, as {@link alreadyHolds} answers. */
  held: boolean;
  /** What undo writes back. The node's value where it holds neither the
   *  stated `from` nor `to`: another write overtook the `from` the op was
   *  built with. Otherwise `from`, which may name the state before a gesture
   *  whose own transient writes the node holds now. */
  prior: T;
}

/** {@link Prior} for a write of `to` over node `id`, its value read by `read`
 *  and compared by `same`. Where the adapter reads no node, `from` stands in. */
export function priorFor<T>(
  adapter: unknown, id: string, from: T, to: T,
  read: (node: Record<string, unknown>) => T, same: (a: T, b: T) => boolean,
): Prior<T> {
  const node = liveNode(adapter, id);
  if (node === undefined) return { held: same(from, to), prior: from };
  if (node === null) return { held: false, prior: from };
  const live = read(node);
  const held = same(live, to);
  return { held, prior: held || same(live, from) ? from : live };
}
