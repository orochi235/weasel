/**
 * The versions behind `Scene.childrenVersion`: the last change after which each container's children may read
 * otherwise, caught up from the touch journal when asked.
 */
import { createAncestorClimb } from './hierarchy/ancestorClimb';
import { sourcesOf, type DependentsIndex } from './derived/dependents';
import type { JournalSpan, TouchJournal } from './store/touchJournal';
import type { NodeId } from '@weasel-js/routing';

export interface ChildrenVersionsEnv {
  journal: TouchJournal;
  nodes: ReadonlyMap<NodeId, { parent: NodeId | null; dependsOn?: unknown }>;
  dependents: Pick<DependentsIndex, 'dependentsOf' | 'isEmpty' | 'links' | 'version'>;
  /** Nodes hugging their children. */
  childDerived: ReadonlySet<NodeId>;
}

const NONE: readonly NodeId[] = [];

/** Under each container, at any depth, the nodes a derivation names or belongs to. Kept until {@link reset}, or until
 *  a derivation is declared or dropped, so a container dragged with many children looks them up rather than walking. */
function createCarriedLinks({ nodes, dependents }: ChildrenVersionsEnv) {
  let kept: { version: number; under: Map<NodeId, NodeId[]> } | null = null;
  const build = (): Map<NodeId, NodeId[]> => {
    const linked = new Set<NodeId>();
    for (const [source, deriving] of dependents.links()) {
      linked.add(source);
      for (const id of deriving) linked.add(id);
    }
    const under = new Map<NodeId, NodeId[]>();
    for (const id of linked) {
      for (let at = nodes.get(id)?.parent ?? null; at !== null; at = nodes.get(at)?.parent ?? null) {
        const list = under.get(at);
        if (list) list.push(id);
        else under.set(at, [id]);
      }
    }
    return under;
  };
  return {
    /** Forget it: a node was added, removed or moved to another container. */
    reset(): void { kept = null; },
    under(id: NodeId): readonly NodeId[] {
      if (kept?.version !== dependents.version()) kept = { version: dependents.version(), under: build() };
      return kept.under.get(id) ?? NONE;
    },
  };
}

/** `parent`'s version, with the journal already holding every change so far. */
export function createChildrenVersions(env: ChildrenVersionsEnv): (parent: NodeId | null) => number {
  const { journal, nodes, dependents, childDerived } = env;
  const carried = createCarriedLinks(env);
  /** The journal token last caught up to, the version each parent last moved at, and the version every parent moved at
   *  when the journal could not say which. */
  let token = journal.token();
  let clock = 0;
  let everyParent = 0;
  let absentParent = 0;
  const versions = new Map<NodeId | null, number>();

  /** The ids `span` changed and those that may read otherwise for it: what derives from one, and what hugs one. Nodes
   *  only carried by a container that moved read as they did, and are left out. */
  function rereadBy({ content, parents }: JournalSpan): ReadonlySet<NodeId> {
    if (dependents.isEmpty() && childDerived.size === 0) return content;
    const reread = new Set<NodeId>();
    const seen = new Set<NodeId>();
    const queue: NodeId[] = [];
    const visit = (id: NodeId): void => {
      if (seen.has(id)) return;
      seen.add(id);
      queue.push(id);
    };
    function add(id: NodeId): void {
      if (reread.has(id)) return;
      reread.add(id);
      visit(id);
      climb(nodes.get(id)?.parent ?? null);
    }
    // A node deriving from a container reads its child list and, through `DerivedDep.children`, its descendants, so a
    // change under any ancestor reaches what derives from that ancestor; a hugging ancestor moves itself.
    const climb = createAncestorClimb({
      parentOf: (id) => nodes.get(id)?.parent ?? null,
      hugs: (id) => childDerived.has(id),
      dependentsOf: (id) => dependents.dependentsOf(id),
      deriving: !dependents.isEmpty(),
    }, add);
    for (const id of content) add(id);
    for (const p of parents) climb(p);
    while (queue.length > 0) {
      const id = queue.pop()!;
      for (const d of dependents.dependentsOf(id)) add(d);
      if (dependents.isEmpty()) continue;
      // A node that derives reads its sources in its container's frame, so one carried reads otherwise.
      for (const c of carried.under(id)) (sourcesOf(nodes.get(c)).length > 0 ? add : visit)(c);
    }
    return reread;
  }

  function catchUp(): void {
    const now = journal.token();
    if (now === token) return;
    const span = journal.since(token);
    token = now;
    clock++;
    if (span === 'unknown') {
      carried.reset();
      versions.clear();
      everyParent = clock;
      return;
    }
    if (span.parents.size > 0) carried.reset();
    for (const id of rereadBy(span)) {
      const node = nodes.get(id);
      if (node !== undefined && (node.parent === null || nodes.has(node.parent))) versions.set(node.parent, clock);
    }
    for (const p of span.parents) if (p === null || nodes.has(p)) versions.set(p, clock);
    for (const id of span.membership ?? NONE) {
      if (nodes.has(id)) versions.set(id, clock);
      else {
        versions.delete(id);
        absentParent = clock;
      }
    }
  }

  return (parent) => {
    catchUp();
    const version = parent !== null && !nodes.has(parent) ? absentParent : versions.get(parent) ?? 0;
    return Math.max(version, everyParent);
  };
}
