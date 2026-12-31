/**
 * The climb a change-tracking walk makes from a changed node to the root. `DerivedDep.children` hands a derivation its
 * dependency's children, at any depth, so a node deriving from a container can change when any node under it does; and
 * a container hugging its children moves when one does. One climb answers both for every ancestor, once per walk.
 */
import type { NodeId } from '@weasel-js/routing';

export interface AncestorClimbEnv {
  parentOf(id: NodeId): NodeId | null;
  /** Whether the node hugs its children (`dependsOn: 'children'`), and so is reached itself. */
  hugs(id: NodeId): boolean;
  /** The nodes deriving from `id` directly; empty when nothing derives. */
  dependentsOf(id: NodeId): Iterable<NodeId>;
  /** Whether any node derives from another, so ancestors' dependents need reading at all. */
  deriving: boolean;
}

/** A climb for one walk: `climb(from)` hands `add` every ancestor from `from` up that hugs its children, and every
 *  ancestor's direct dependents, each ancestor once across the walk, since an ancestor climbed already had its own
 *  ancestors climbed with it. */
export function createAncestorClimb(env: AncestorClimbEnv, add: (id: NodeId) => void): (from: NodeId | null) => void {
  const climbed = new Set<NodeId>();
  return (from) => {
    for (let at = from; at !== null && !climbed.has(at); at = env.parentOf(at)) {
      climbed.add(at);
      if (env.hugs(at)) add(at);
      if (env.deriving) for (const d of env.dependentsOf(at)) add(d);
    }
  };
}
