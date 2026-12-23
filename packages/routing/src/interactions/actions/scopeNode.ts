/**
 * The tree both input registries hang on. A provider is a root; every canvas
 * mounts a scope under the registry in scope; a yoke sits between the two. A
 * registration lives in the node it was made in, and a lookup starts at a leaf
 * and walks up, so one canvas never answers for another.
 */
import { createEmitter, type Emitter } from '@weasel-js/registry';

/** What every node of one tree shares: a version and the listeners to it. */
export interface ScopeTree {
  version: number;
  readonly listeners: Emitter;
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

/** One node of a scope tree: its parent, its children and which child is active. `DepNode` and `ToolNode`
 *  extend it with what each registry stores. */
export class ScopeNode<N extends ScopeNode<N>> {
  readonly tree: ScopeTree;
  private readonly children: N[] = [];
  private activeChild: N | null = null;
  /** The same tier's nodes in other trees, which mount, leave and activate with this one. */
  readonly siblings: MovableNode[] = [];

  /** `descends`: whether reads made here answer from the active child down —
   *  true for a root or a yoke, which chrome reads through; false for a scope,
   *  which answers for itself even with a scope nested inside it. */
  constructor(readonly parent: N | null, readonly descends: boolean) {
    this.tree = parent ? parent.tree : { version: 0, listeners: createEmitter() };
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

  /** Make this node, and each sibling in its own tree, the one its ancestors resolve through. */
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
    if (parent.activeChild === (this as unknown as N)) parent.activeChild = null;
    return true;
  }

  /** @internal The silent half of {@link activate}. */
  point(): boolean {
    let moved = false;
    for (let n = this as unknown as N; n.parent; n = n.parent) {
      if (n.parent.activeChild !== n) {
        n.parent.activeChild = n;
        moved = true;
      }
    }
    return moved;
  }

  /** The node a lookup made here starts from: down the active children, or the
   *  newest where nothing has been activated yet. A yoke with no members, yet
   *  or any longer, is passed over — there is no canvas behind it to answer. */
  leaf(): N {
    let n = this as unknown as N;
    for (;;) {
      const active = n.activeChild;
      const next: N | null = active && !active.empty() ? active : n.newestMember();
      if (!next) return n;
      n = next;
    }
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
    let root = this as unknown as N;
    while (root.parent) root = root.parent;
    for (const n of root.leaf().chain()) if (n === (this as unknown as N)) return true;
    return false;
  }

  /** This node, then each ancestor up to the root. */
  *chain(): Generator<N> {
    for (let n: N | null = this as unknown as N; n; n = n.parent) yield n;
  }
}
