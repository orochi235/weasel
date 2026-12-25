/**
 * The scene's touched-ids feed: which nodes its changes reached since a
 * reader's last look, so an index over the scene updates those alone.
 */
import { sourcesOf, type DependentsIndex } from './dependents';
import { nodeMemoGeneration } from './nodeMemo';
import { outsideGeneration } from './outsideReads';
import { TOUCH_CHILDREN, TOUCH_CONTENT, TOUCH_ORDER, type TouchJournal } from './touchJournal';
import type { NodeId } from './types';

/** What changed in a scene since a token: see {@link SceneTouchesMembers.changesSince}. */
export interface SceneTouches {
  /** Pass this to the next call. */
  readonly token: number;
  /**
   * Every node whose paint, pose or box can have changed — the ones an op
   * named, every node deriving from one, every descendant, each container
   * hugging its children above one, and each node a pose preview or a scroll
   * set or cleared. Ids no longer in the scene are among them. `'unknown'`
   * when the journal no longer reaches back to the token, or something
   * outside the nodes changed: start over from the whole scene.
   */
  readonly ids: ReadonlySet<NodeId> | 'unknown';
  /** Containers whose children changed, `null` standing for the roots. Empty under `'unknown'`. */
  readonly parents: ReadonlySet<NodeId | null>;
  /** Whether the render order can have moved. Always true under `'unknown'`. */
  readonly structural: boolean;
}

/** The touched-ids feed a scene carries: what each change since a token touched. */
export interface SceneTouchesMembers {
  /**
   * What changed since `token`, a token an earlier call answered. Without one,
   * or once the journal no longer reaches back that far, `ids` is `'unknown'`.
   * The journal is bounded, so a reader that falls far behind starts over, as
   * it would on its first read.
   */
  changesSince(token?: number): SceneTouches;
  /**
   * A count that moves whenever a child of `parent` (`null` for the roots) can have changed, or the list of them: a
   * child added, removed, moved in or out or reordered, a child's own pose, data, flag or field written, or shown
   * otherwise by a preview or a scroll, or what a child derives from changed. Two equal answers mean every child
   * reads as it did, so a reader of many children can hold what it made of them between the two. It can move with
   * nothing changed (a change the scene cannot place moves every parent's), never the other way. Costs nothing on a
   * write; a read catches up with the changes since the last one.
   */
  childrenVersion(parent: NodeId | null): number;
}

/** The view state one session holds: its pose previews and its scroll offsets. */
interface ShownSource {
  getGeneration(): number;
  ids(): Iterable<NodeId>;
}

export interface SceneTouchesEnv {
  journal: TouchJournal;
  nodes: ReadonlyMap<NodeId, { parent: NodeId | null; children?: readonly NodeId[]; dependsOn?: unknown }>;
  dependents: Pick<DependentsIndex, 'dependentsOf' | 'isEmpty'>;
  childDerived: ReadonlySet<NodeId>;
  /** Call `fn` with each session's previews and scroll. */
  eachShown(fn: (source: ShownSource) => void): void;
}

const EMPTY: ReadonlySet<never> = new Set();

export interface SceneTouchesFeed extends SceneTouchesMembers {
  /** Record what an op of `kind` with `payload` touched. */
  noteOp(kind: string, payload: unknown): void;
  /** Before an op runs, record the containers its nodes are about to leave:
   *  an untracked reparent can have moved a node from where its payload says. */
  noteLeaving(kind: string, payload: unknown): void;
}

export function createSceneTouches(env: SceneTouchesEnv): SceneTouchesFeed {
  const { journal, nodes } = env;
  /** Each preview or scroll table's generation and ids when last looked at. */
  const shown = new WeakMap<ShownSource, { at: number; ids: NodeId[] }>();
  let ambient = [nodeMemoGeneration(), outsideGeneration()];

  function noteOp(kind: string, payload: unknown): void {
    const p = (payload ?? {}) as {
      id?: unknown; parent?: NodeId | null; fromParent?: NodeId | null; toParent?: NodeId | null;
      nodes?: readonly { id: NodeId }[]; detached?: readonly { parent: NodeId | null }[];
    };
    if (!kind.startsWith('kit:')) {
      // A consumer's op says nothing of what it reaches.
      journal.reset();
      return;
    }
    switch (kind) {
      case 'kit:add':
        journal.note(p.id as NodeId, TOUCH_CONTENT);
        journal.note(p.parent ?? null, TOUCH_CHILDREN);
        return;
      case 'kit:remove':
        for (const n of p.nodes ?? []) journal.note(n.id, TOUCH_CONTENT);
        for (const d of p.detached ?? []) journal.note(d.parent, TOUCH_CHILDREN);
        return;
      case 'kit:move':
        journal.note(p.id as NodeId, TOUCH_CONTENT);
        journal.note(p.fromParent ?? null, TOUCH_CHILDREN);
        journal.note(p.toParent ?? null, TOUCH_CHILDREN);
        return;
      case 'kit:setLayer':
        journal.note(p.id as NodeId, TOUCH_CONTENT | TOUCH_ORDER);
        return;
      // A layer's visibility, lock, parallax or place reaches every node on it, and the render order; a name, or a
      // layer added or taken away, changes the layer stack a reader of the whole scene holds: start over.
      case 'kit:setLayerVisible':
      case 'kit:setLayerLocked':
      case 'kit:setLayerParallax':
      case 'kit:moveLayer':
      case 'kit:renameLayer':
      case 'kit:addLayer':
      case 'kit:removeLayer':
        journal.reset();
        return;
      default:
        // One node's own field: its pose, data, a declared field or a flag.
        if (typeof p.id === 'string') journal.note(p.id as NodeId, TOUCH_CONTENT);
        else journal.reset();
    }
  }

  /** The journal token {@link childrenVersion} last caught up to, the version each parent last moved at, and the
   *  version every parent moved at when the journal could not say which. */
  let versionToken = journal.token();
  let clock = 0;
  let everyParent = 0;
  const versions = new Map<NodeId | null, number>();

  function childrenVersion(parent: NodeId | null): number {
    poll();
    const now = journal.token();
    if (now !== versionToken) {
      const span = journal.since(versionToken);
      versionToken = now;
      clock++;
      if (span === 'unknown') {
        versions.clear();
        everyParent = clock;
      } else {
        for (const id of rereadBy(span)) {
          const node = nodes.get(id);
          // An id the scene no longer holds left its parent's list, which the journal names as a parent.
          if (node !== undefined) versions.set(node.parent, clock);
        }
        for (const p of span.parents) versions.set(p, clock);
      }
    }
    return Math.max(versions.get(parent) ?? 0, everyParent);
  }

  function noteLeaving(kind: string, payload: unknown): void {
    if (kind !== 'kit:add' && kind !== 'kit:move' && kind !== 'kit:remove') return;
    const p = payload as { id?: NodeId; detached?: readonly { id: NodeId }[] };
    const leave = (id: NodeId): void => {
      const node = nodes.get(id);
      if (node !== undefined) journal.note(node.parent, TOUCH_CHILDREN);
    };
    if (p.id !== undefined) leave(p.id);
    for (const d of p.detached ?? []) leave(d.id);
  }

  /** Bring the journal up to date with what is not an op: previews, scroll, and ambient generations. */
  function poll(): void {
    const now = [nodeMemoGeneration(), outsideGeneration()];
    if (now[0] !== ambient[0] || now[1] !== ambient[1]) {
      ambient = now;
      journal.reset();
    }
    env.eachShown((source) => {
      const at = source.getGeneration();
      const held = shown.get(source);
      if (held !== undefined && held.at === at) return;
      const ids = [...source.ids()];
      // Before and after together hold every id whose entry was set, changed or cleared.
      for (const id of held?.ids ?? []) journal.note(id, TOUCH_CONTENT);
      for (const id of ids) journal.note(id, TOUCH_CONTENT);
      shown.set(source, { at, ids });
    });
  }

  /** The ids a change reaches that may themselves read otherwise: not those only carried by a container that moved. */
  function rereadBy({ content, parents }: { content: ReadonlySet<NodeId>; parents: ReadonlySet<NodeId | null> }): ReadonlySet<NodeId> {
    if (env.dependents.isEmpty() && env.childDerived.size === 0) return content;
    const reread = new Set<NodeId>();
    reached(content, parents, reread);
    return reread;
  }

  /** `content` with everything a change to it reaches. `reread`, given, collects the {@link rereadBy} ids among them. */
  function reached(content: ReadonlySet<NodeId>, parents: ReadonlySet<NodeId | null>, reread?: Set<NodeId>): Set<NodeId> {
    const out = new Set<NodeId>();
    const queue: NodeId[] = [];
    const add = (id: NodeId, carried = false): void => {
      if (!carried) reread?.add(id);
      if (out.has(id)) return;
      out.add(id);
      queue.push(id);
    };
    for (const id of content) add(id);
    const hugging = (from: NodeId | null): void => {
      for (let cursor = from; cursor !== null;) {
        if (env.childDerived.has(cursor)) add(cursor);
        cursor = nodes.get(cursor)?.parent ?? null;
      }
    };
    if (env.childDerived.size > 0) for (const p of parents) hugging(p);
    const deriving = !env.dependents.isEmpty();
    // A node deriving from a container can read its child list.
    if (deriving) for (const p of parents) if (p !== null) for (const d of env.dependents.dependentsOf(p)) add(d);
    while (queue.length > 0) {
      const id = queue.pop()!;
      // What derives from an id outlives its removal, so it is reached either way. Direct edges only: the queue
      // carries each dependent on to its own.
      if (deriving) for (const d of env.dependents.dependentsOf(id)) add(d);
      const node = nodes.get(id);
      if (node === undefined) continue;
      // A node that derives reads its sources in its container's frame, so one carried reads otherwise.
      for (const c of node.children ?? []) add(c, reread !== undefined && sourcesOf(nodes.get(c)).length === 0);
      if (env.childDerived.size > 0) hugging(node.parent);
    }
    return out;
  }

  return {
    noteOp,
    noteLeaving,
    childrenVersion,
    changesSince(token) {
      poll();
      const now = journal.token();
      const span = token === undefined ? 'unknown' : journal.since(token);
      if (span === 'unknown') return { token: now, ids: 'unknown', parents: EMPTY, structural: true };
      if (span.content.size === 0 && span.parents.size === 0) {
        return { token: now, ids: EMPTY, parents: EMPTY, structural: span.structural };
      }
      return { token: now, ids: reached(span.content, span.parents), parents: span.parents, structural: span.structural };
    },
  };
}
