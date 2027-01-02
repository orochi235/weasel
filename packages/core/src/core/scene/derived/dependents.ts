/**
 * Which nodes must recompute when a given node's pose changes — the reverse
 * index, plus {@link dependencyIdsOf}, the forward read it is built from.
 */
import type { Scene } from '../types';
import type { NodeId } from '@weasel-js/routing';
import { sameList } from '@weasel-js/registry';

const NONE: readonly NodeId[] = Object.freeze([]);

/** The nodes in `scene` that list `id` in their `dependsOn`, directly or through others, less any inside `id`'s own
 *  subtree. An id can be looked up before it is added or after it is removed. */
export function sceneDependentsOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: NodeId,
): readonly NodeId[] {
  const present = scene.get(id) !== undefined;
  // The removal closure holds every dependent, and also each one's subtree and its descendants' dependents: keep
  // only the nodes a chain of `dependsOn` lists leads back to `id` from.
  const deriving = new Map<NodeId, NodeId[]>();
  for (const c of present ? scene.removalClosure([id]) : scene.nodes.keys()) {
    for (const s of sourcesOf(scene.get(c))) {
      const list = deriving.get(s);
      if (list) list.push(c);
      else deriving.set(s, [c]);
    }
  }
  const reached = new Set<NodeId>([id]);
  const out: NodeId[] = [];
  const stack = [id];
  while (stack.length > 0) {
    for (const d of deriving.get(stack.pop()!) ?? NONE) {
      if (reached.has(d)) continue;
      reached.add(d);
      stack.push(d);
      if (!present || !scene.ancestorsOf(d).includes(id)) out.push(d);
    }
  }
  return out;
}

/** The ids `node` names in its `dependsOn`, in order: none for a node naming `'children'` or nothing. */
export const sourcesOf = (node: { dependsOn?: unknown } | undefined): readonly NodeId[] =>
  (Array.isArray(node?.dependsOn) ? node.dependsOn as readonly NodeId[] : NONE);

/**
 * The nodes `node`'s geometry derives from: the ids it named, or its own
 * children when it named `'children'`.
 *
 * The `'children'` form is deliberately absent from the reverse index — a
 * container is not a dependent of the children it hugs, or deleting one child
 * would cascade the whole group away. Its invalidation is the ancestor walk in
 * `scene.ts` instead.
 */
export function dependencyIdsOf(
  node: { id: NodeId; dependsOn?: readonly NodeId[] | 'children' },
  childrenOf: (id: NodeId) => readonly NodeId[],
): readonly NodeId[] {
  const deps = node.dependsOn;
  if (deps === undefined) return NONE;
  return deps === 'children' ? childrenOf(node.id) : deps;
}

export interface DependentsIndex {
  add(id: NodeId, deps: readonly NodeId[]): void;
  /** Forget what `id` declared. Deliberately not symmetric: who depends on
   *  `id` is those nodes' declaration, not `id`'s, and outlives its removal. */
  remove(id: NodeId): void;
  /** Forget every registration. */
  clear(): void;
  /** True when nothing derives from anything. */
  isEmpty(): boolean;
  /** Each node something derives from, with what derives from it. */
  links(): Iterable<readonly [NodeId, ReadonlySet<NodeId>]>;
  /** Moves whenever a registration is made or dropped. */
  version(): number;
  dependentsOf(id: NodeId): Iterable<NodeId>;
  /** Nodes that derive from `id` directly or through a chain. Excludes `id`
   *  itself unless a cycle leads back to it. */
  transitiveDependentsOf(id: NodeId): Iterable<NodeId>;
}

export function createDependentsIndex(): DependentsIndex {
  /** dependency -> nodes deriving from it */
  const forward = new Map<NodeId, Set<NodeId>>();
  /** dependent -> the dependencies it registered against */
  const reverse = new Map<NodeId, readonly NodeId[]>();
  let version = 0;

  /** Drop `id`'s registrations against its current dependencies. Shared by
   *  `add` (which re-registers after) and `remove` (which does not). */
  function detachOwnDeps(id: NodeId): void {
    const old = reverse.get(id);
    if (old === undefined) return;
    version++;
    for (const dep of old) {
      const set = forward.get(dep);
      if (set === undefined) continue;
      set.delete(id);
      if (set.size === 0) forward.delete(dep);
    }
    reverse.delete(id);
  }

  return {
    add(id, deps) {
      detachOwnDeps(id);
      if (deps.length === 0) return;
      version++;
      reverse.set(id, [...deps]);
      for (const dep of deps) {
        let set = forward.get(dep);
        if (set === undefined) { set = new Set(); forward.set(dep, set); }
        set.add(id);
      }
    },

    remove(id) {
      detachOwnDeps(id);
    },

    clear() {
      version++;
      forward.clear();
      reverse.clear();
    },

    isEmpty() {
      return forward.size === 0;
    },

    links: () => forward,

    version: () => version,

    dependentsOf(id) {
      const set = forward.get(id);
      return set === undefined ? NONE : [...set];
    },

    transitiveDependentsOf(id) {
      // Runs per node per frame; the miss must not allocate.
      const direct = forward.get(id);
      if (direct === undefined) return NONE;
      const out = new Set<NodeId>();
      const stack: NodeId[] = [...direct];
      while (stack.length > 0) {
        const next = stack.pop()!;
        if (out.has(next)) continue;   // also what stops a cycle
        out.add(next);
        for (const d of forward.get(next) ?? []) stack.push(d);
      }
      return out;
    },
  };
}

/**
 * Whether two `dependsOn` values name the same thing, so a retarget to what a
 * node already declares can be elided. Order is part of it: a router reads its
 * ends positionally, and swapping them reverses the edge.
 */
export function sameDependsOn(
  a: readonly NodeId[] | 'children' | undefined,
  b: readonly NodeId[] | 'children' | undefined,
): boolean {
  if (a === b) return true;
  if (a === undefined || b === undefined) return false;
  if (a === 'children' || b === 'children') return false;
  return sameList(a, b);
}
