/**
 * The removal half of a scene's pose-write report: each node a change takes
 * off screen, read as it was shown just before it went.
 */
import { deepEqual } from '@weasel-js/registry';
import { composesFrames, type PoseComposition } from '../posing/composeFrame';
import type { PoseRemoval, PoseWrite, RemovedNode, ShownNode } from './poseWrites';
import { carryBoxPath } from '../derived/depFrame';
import { snapshotPose } from './poseSnapshot';
import type { NodeId } from '../types';

export interface RemovalView<TPose, TNode> {
  shown(id: NodeId): ShownNode<TPose, TNode> | undefined;
  parent(id: NodeId): NodeId | null | undefined;
  definesFrame(node: TNode): boolean;
}

interface Parented { id: NodeId; parent: NodeId | null }

const fixedToParent = (node: unknown): boolean => (node as { scrollWithParent?: boolean }).scrollWithParent === false;

export interface RemovalLog<TPose, TNode> {
  /** Read what removing `roots` and their descendants among `nodes` takes off
   *  screen, before the removal runs; the returned call records it once it
   *  has. A node `pending` holds as added by this change is dropped from it
   *  and goes unreported. Each node's `pose` is the one it stores. */
  seeOff(
    roots: readonly Parented[],
    nodes: readonly (Parented & { pose: TPose })[],
    how: Pick<PoseRemoval<TPose, TNode>, 'origin' | 'label'>,
    pending: Map<NodeId, PoseWrite<TPose>>,
  ): () => void;
  /** Forget `id`'s removal — it is back — and answer the pose it stored before this change. */
  takeBack(id: NodeId): TPose | undefined;
  /** The removals since the last drain, a child removed with its parent
   *  carried beneath it. */
  drain(): Map<RemovalView<TPose, TNode>, PoseRemoval<TPose, TNode>[]>;
  /** Whether any removal waits for a drain. */
  held(): boolean;
  savepoint(): () => void;
  clear(): void;
}

/** A removed node while its change runs: `up` is the removal it rides
 *  beneath, if any, and `how` stamps it should it become a root. */
interface Gone<TPose, TNode> {
  id: NodeId;
  parent: NodeId | null;
  readings: Map<RemovalView<TPose, TNode>, { shown: ShownNode<TPose, TNode>; frame: TPose | null }>;
  /** The pose it stored before this change, override left out. */
  before: TPose;
  children: Gone<TPose, TNode>[];
  up: Gone<TPose, TNode> | undefined;
  how: Pick<PoseRemoval<TPose, TNode>, 'origin' | 'label'>;
}

function reportFor<TPose, TNode>(
  view: RemovalView<TPose, TNode>,
  roots: Iterable<Gone<TPose, TNode>>,
  gone: ReadonlyMap<NodeId, Gone<TPose, TNode>>,
  composition: PoseComposition<TPose>,
  reportParent: (g: Gone<TPose, TNode>, view: RemovalView<TPose, TNode>) => NodeId | null,
  childFrame: (view: RemovalView<TPose, TNode>, shown: ShownNode<TPose, TNode>, above: TPose | null, fixed?: boolean) => TPose | null,
  frameUnder: (view: RemovalView<TPose, TNode>, id: NodeId | null, fixed?: boolean) => TPose | null,
): PoseRemoval<TPose, TNode>[] {
  const { compose, decompose } = composition;
  const composes = composesFrames(composition);
  type Placed = { frame: TPose | null; unscrolled: TPose | null; node: RemovedNode<TPose, TNode>; children: RemovedNode<TPose, TNode>[] };
  const placed = new Map<NodeId, Placed>();
  const placing = new Set<NodeId>();
  const out: PoseRemoval<TPose, TNode>[] = [];

  function place(g: Gone<TPose, TNode>): Placed | undefined {
    const known = placed.get(g.id);
    if (known) return known;
    const reading = g.readings.get(view);
    if (!reading || placing.has(g.id)) return undefined;
    placing.add(g.id);
    const { shown, frame: old } = reading;
    const world = !composes || old === null ? shown.pose : compose(old, shown.pose);
    let parent = reportParent(g, view);
    let up: Placed | undefined;
    let frame: TPose | null = null;
    let pose = world;
    while (parent !== null && !placing.has(parent)) {
      const departed = gone.get(parent);
      up = departed && place(departed);
      if (up || (!departed && view.parent(parent) !== undefined)) {
        const fixed = fixedToParent(shown.node);
        frame = up ? (fixed ? up.unscrolled : up.frame) : frameUnder(view, parent, fixed);
        const local = frame === null ? world : decompose(frame, world);
        if (local !== null && local !== undefined) {
          pose = deepEqual(old, frame) ? shown.pose : local;
          break;
        }
      }
      parent = departed ? reportParent(departed, view) : view.parent(parent) ?? null;
      frame = null;
      up = undefined;
    }
    if (parent !== null && placing.has(parent)) parent = null;
    placing.delete(g.id);
    const children: RemovedNode<TPose, TNode>[] = [];
    const path = shown.path && carryBoxPath(shown.path, shown.pose, pose);
    const node = { id: g.id, ...shown, pose, children, ...(path ? { path } : {}) };
    const result = {
      frame: childFrame(view, node, frame),
      unscrolled: composes && view.definesFrame(node.node) ? world : frame,
      node, children,
    };
    placed.set(g.id, result);
    if (up) up.children.push(node);
    else out.push({ parent, ...node, ...g.how });
    return result;
  }

  function visit(g: Gone<TPose, TNode>): void {
    place(g);
    for (const child of g.children) visit(child);
  }
  for (const root of roots) visit(root);
  return out;
}

function markRemovals<TPose, TNode>(
  roots: Map<NodeId, Gone<TPose, TNode>>,
  gone: Map<NodeId, Gone<TPose, TNode>>,
  temporaryParents: Map<NodeId, NodeId | null>,
): () => void {
  const previous = gone.size ? [...gone.values()].map((g) => ({ ...g, children: [...g.children] })) : [];
  const rootIds = [...roots.keys()];
  const temporary = temporaryParents.size ? new Map(temporaryParents) : undefined;
  return () => {
    roots.clear();
    gone.clear();
    temporaryParents.clear();
    for (const g of previous) gone.set(g.id, g);
    for (const g of previous) {
      g.children = g.children.map((c) => gone.get(c.id)!);
      if (g.up) g.up = gone.get(g.up.id);
    }
    for (const id of rootIds) roots.set(id, gone.get(id)!);
    if (temporary) for (const [id, parent] of temporary) temporaryParents.set(id, parent);
  };
}

export function createRemovalLog<TPose, TNode>(
  composition: PoseComposition<TPose>,
  views: () => Iterable<RemovalView<TPose, TNode>>,
): RemovalLog<TPose, TNode> {
  const roots = new Map<NodeId, Gone<TPose, TNode>>();
  const gone = new Map<NodeId, Gone<TPose, TNode>>();
  const temporaryParents = new Map<NodeId, NodeId | null>();
  const clear = (): void => {
    roots.clear();
    gone.clear();
    temporaryParents.clear();
  };
  const held = (): boolean => roots.size > 0 || temporaryParents.size > 0;
  const { compose } = composition;
  const composes = composesFrames(composition);

  function childFrame(view: RemovalView<TPose, TNode>, shown: ShownNode<TPose, TNode>, above: TPose | null, fixed = false): TPose | null {
    if (!composes || !view.definesFrame(shown.node)) return above;
    const world = above === null ? shown.pose : compose(above, shown.pose);
    return !fixed && shown.scroll && composition.scroll ? composition.scroll(world, shown.scroll) : world;
  }

  function frameUnder(view: RemovalView<TPose, TNode>, id: NodeId | null, fixed = false): TPose | null {
    if (!composes || id === null) return null;
    const shown = view.shown(id);
    if (!shown) return null;
    const parent = view.parent(id) ?? null;
    if (!view.definesFrame(shown.node)) return frameUnder(view, parent, fixed);
    return childFrame(view, shown, frameUnder(view, parent, fixedToParent(shown.node)), fixed);
  }

  function reportParent(r: Gone<TPose, TNode>, view: RemovalView<TPose, TNode>): NodeId | null {
    let parent = r.parent;
    while (parent !== null && !gone.has(parent) && view.parent(parent) === undefined && temporaryParents.has(parent)) {
      parent = temporaryParents.get(parent) ?? null;
    }
    return parent;
  }

  function asRoot(g: Gone<TPose, TNode>): void {
    g.up = undefined;
    roots.set(g.id, g);
  }

  return {
    seeOff(removedRoots, nodes, how, pending) {
      const under = new Map<NodeId | null, Parented[]>();
      const stored = new Map<NodeId, TPose>();
      for (const n of nodes) {
        stored.set(n.id, n.pose);
        const list = under.get(n.parent);
        if (list) list.push(n);
        else under.set(n.parent, [n]);
      }
      const listening = [...views()];
      const see = (n: Parented, parent?: Gone<TPose, TNode>): Gone<TPose, TNode> => {
        const readings: Gone<TPose, TNode>['readings'] = new Map();
        for (const view of listening) {
          const shown = view.shown(n.id);
          if (!shown) continue;
          const above = parent?.readings.get(view);
          const fixed = fixedToParent(shown.node);
          const frame = above && (!fixed || view.definesFrame(above.shown.node))
            ? childFrame(view, above.shown, above.frame, fixed)
            : frameUnder(view, n.parent, fixed);
          readings.set(view, {
            shown: { ...shown, pose: snapshotPose(shown.pose), ...(shown.path ? { path: snapshotPose(shown.path) } : {}) },
            frame: frame === null ? null : snapshotPose(frame),
          });
        }
        const before = pending.get(n.id)?.from ?? stored.get(n.id)!;
        const g: Gone<TPose, TNode> = { id: n.id, parent: n.parent, readings, before, children: [], up: undefined, how };
        g.children = (under.get(n.id) ?? []).map((c) => see(c, g));
        return g;
      };
      const seen = removedRoots.map((root) => see(root));
      return () => {
        const added = new Set<NodeId>();
        for (const n of nodes) {
          const w = pending.get(n.id);
          if (w && w.from === undefined) added.add(n.id);
          pending.delete(n.id);
        }
        // A node this change added goes unreported; what it held rides on in its place.
        const keep = (g: Gone<TPose, TNode>): Gone<TPose, TNode>[] => {
          const kids = g.children.flatMap(keep);
          if (added.has(g.id)) {
            temporaryParents.set(g.id, g.parent);
            for (const k of kids) k.parent = g.parent;
            return kids;
          }
          g.children = kids;
          for (const k of kids) k.up = g;
          gone.set(g.id, g);
          return [g];
        };
        for (const g of seen.flatMap(keep)) asRoot(g);
      };
    },
    takeBack(id) {
      const g = gone.get(id);
      if (!g) return undefined;
      gone.delete(id);
      if (g.up) g.up.children.splice(g.up.children.indexOf(g), 1);
      else roots.delete(id);
      // What it took along and is not back yet is still removed, now from it.
      for (const c of g.children) asRoot(c);
      return g.before;
    },
    drain() {
      const reports = new Map<RemovalView<TPose, TNode>, PoseRemoval<TPose, TNode>[]>();
      if (roots.size) {
        for (const view of views()) reports.set(view, reportFor(view, roots.values(), gone, composition, reportParent, childFrame, frameUnder));
      }
      clear();
      return reports;
    },
    held,
    clear,
    savepoint: () => held() ? markRemovals(roots, gone, temporaryParents) : clear,
  };
}
