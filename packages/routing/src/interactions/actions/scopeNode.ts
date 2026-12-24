/**
 * The tree both input registries hang on. A provider is a root; every canvas
 * mounts a scope under the registry in scope; a yoke sits between the two. A
 * registration lives in the node it was made in, and a lookup starts at a leaf
 * and walks up, so one canvas never answers for another.
 */
import { createEmitter, type Emitter } from '@weasel-js/registry';

/** What every node of one tree shares: a version, the listeners to it, and the order its nodes were activated in. */
export interface ScopeTree {
  version: number;
  readonly listeners: Emitter;
  /** The nodes activated and not since unmounted, the latest last. A canvas may be activated a moment before it
   *  mounts, so a reader checks that one is mounted. */
  readonly activated: object[];
}

/** A node of any tree, as {@link moveTogether} moves it: each step says whether it moved anything, and tells no one. */
export interface MovableNode {
  readonly tree: ScopeTree;
  join(): boolean;
  leave(): boolean;
  point(): boolean;
}

/** Move every one of `nodes` by `step`, then tell the listeners of each tree that moved, so none of them reads one tree
 *  moved and another not yet. */
function moveTogether(nodes: readonly MovableNode[], step: 'join' | 'leave' | 'point'): void {
  const moved = nodes.filter((n) => n[step]());
  for (const n of moved) n.tree.version++;
  for (const n of moved) n.tree.listeners.emit();
}

/** One node of a scope tree: its parent and its children. `ActionsNode`, `DepNode` and `ToolNode`
 *  extend it with what each registry stores. */
export class ScopeNode<N extends ScopeNode<N>> {
  readonly tree: ScopeTree;
  private readonly children: N[] = [];
  /** The same tier's nodes in other trees, which mount, leave and activate with this one. */
  readonly siblings: MovableNode[] = [];

  /** `descends`: whether reads made here answer from the active node beneath —
   *  true for a root or a yoke, which chrome reads through; false for a scope,
   *  which answers for itself even with a scope nested inside it. */
  constructor(readonly parent: N | null, readonly descends: boolean) {
    this.tree = parent ? parent.tree : { version: 0, listeners: createEmitter(), activated: [] };
  }

  /** Bump the tree's version and tell every listener in it. */
  changed(): void {
    this.tree.version++;
    this.tree.listeners.emit();
  }

  /** Join the parent's children, newest last, with the siblings; returns the leave. */
  mount(): () => void {
    const tier = [...this.siblings, this];
    moveTogether(tier, 'join');
    let left = false;
    return () => {
      if (left) return;
      left = true;
      moveTogether(tier, 'leave');
    };
  }

  /** Make this node, and each sibling in its own tree, the one its ancestors resolve through, until another is
   *  activated or it unmounts. */
  activate(): void {
    moveTogether([...this.siblings, this], 'point');
  }

  /** @internal The silent half of {@link mount}. */
  join(): boolean {
    this.parent?.children.push(this as unknown as N);
    return this.parent !== null;
  }

  /** @internal The silent half of the leave {@link mount} returns. */
  leave(): boolean {
    const parent = this.parent;
    if (!parent) return false;
    const i = parent.children.lastIndexOf(this as unknown as N);
    if (i !== -1) parent.children.splice(i, 1);
    this.dropActivation();
    return true;
  }

  /** @internal The silent half of {@link activate}: whether the node the root reads through moved. */
  point(): boolean {
    const root = this.root();
    const was = root.leaf();
    this.dropActivation();
    this.tree.activated.push(this);
    return root.leaf() !== was;
  }

  private dropActivation(): void {
    const { activated } = this.tree;
    const i = activated.indexOf(this);
    if (i !== -1) activated.splice(i, 1);
  }

  /** The node a lookup made here starts from: the one last activated of those mounted here, or the newest where none
   *  has been. A scope last activated is the answer even with scopes nested in it; a yoke answers from within. A
   *  yoke with no members, yet or any longer, is passed over — there is no canvas behind it to answer. */
  leaf(): N {
    const used = this.lastActivated();
    if (used) return used.descends ? used.leaf() : used;
    return this.newestMember()?.leaf() ?? (this as unknown as N);
  }

  /** The node last activated beneath this one, or this one itself when it is a scope. */
  private lastActivated(): N | null {
    const { activated } = this.tree;
    for (let i = activated.length - 1; i >= 0; i--) {
      const n = activated[i] as N;
      if (n === (this as unknown as N) ? !this.descends : this.holds(n) && !n.empty()) return n;
    }
    return null;
  }

  /** Whether `n` is mounted somewhere beneath this node. */
  private holds(n: N): boolean {
    for (let at = n; at !== (this as unknown as N); at = at.parent) {
      if (!at.parent?.children.includes(at)) return false;
    }
    return true;
  }

  private newestMember(): N | null {
    for (let i = this.children.length - 1; i >= 0; i--) {
      const c = this.children[i]!;
      if (!c.empty()) return c;
    }
    return null;
  }

  /** A yoke with no canvas anywhere under it: each of its children an empty yoke, if it has any. */
  private empty(): boolean {
    return this.descends && this.children.every((c) => c.empty());
  }

  /** Where a read made through this node starts. */
  start(): N {
    return this.descends ? this.leaf() : (this as unknown as N);
  }

  /** Whether this node is on the path a read from the root takes. */
  isActive(): boolean {
    for (const n of this.root().leaf().chain()) if (n === (this as unknown as N)) return true;
    return false;
  }

  private root(): N {
    let root = this as unknown as N;
    while (root.parent) root = root.parent;
    return root;
  }

  /** This node, then each ancestor up to the root. */
  *chain(): Generator<N> {
    for (let n: N | null = this as unknown as N; n; n = n.parent) yield n;
  }
}
