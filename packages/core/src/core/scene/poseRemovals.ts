/**
 * The removal half of a scene's pose-write report: each node a change takes
 * off screen, read as it was shown just before it went.
 */
import { deepEqual } from '@weasel-js/registry';
import { composesFrames, type PoseComposition } from './composeFrame';
import type { PoseRemoval, PoseWrite, RemovedNode, ShownNode } from './poseWrites';
import { snapshotPose } from './poseSnapshot';
import type { NodeId } from './types';

export interface RemovalView<TPose, TNode> {
  shown(id: NodeId): ShownNode<TPose, TNode> | undefined;
  parent(id: NodeId): NodeId | null | undefined;
  definesFrame(node: TNode): boolean;
}

interface Parented { id: NodeId; parent: NodeId | null }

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

export function createRemovalLog<TPose, TNode>(
  composition: PoseComposition<TPose>,
  views: () => Iterable<RemovalView<TPose, TNode>>,
): RemovalLog<TPose, TNode> {
  const roots = new Map<NodeId, Gone<TPose, TNode>>();
  const gone = new Map<NodeId, Gone<TPose, TNode>>();
  const temporaryParents = new Map<NodeId, NodeId | null>();
  const { compose, decompose } = composition;
  const composes = composesFrames(composition);

  function childFrame(view: RemovalView<TPose, TNode>, shown: ShownNode<TPose, TNode>, above: TPose | null): TPose | null {
    if (!composes || !view.definesFrame(shown.node)) return above;
    const world = above === null ? shown.pose : compose(above, shown.pose);
    return shown.scroll && composition.scroll ? composition.scroll(world, shown.scroll) : world;
  }

  function frameUnder(view: RemovalView<TPose, TNode>, id: NodeId | null): TPose | null {
    if (!composes || id === null) return null;
    const shown = view.shown(id);
    if (!shown) return null;
    return childFrame(view, shown, frameUnder(view, view.parent(id) ?? null));
  }

  function asRemoved(
    g: Gone<TPose, TNode>, view: RemovalView<TPose, TNode>, frame: TPose | null,
  ): RemovedNode<TPose, TNode>[] {
    const reading = g.readings.get(view);
    if (!reading) return [];
    const { shown, frame: old } = reading;
    let pose = shown.pose;
    if (composes && !deepEqual(old, frame)) {
      const world = old === null ? pose : compose(old, pose);
      pose = frame === null ? world : decompose(frame, world) ?? pose;
    }
    const childrenUnder = childFrame(view, { ...shown, pose }, frame);
    return [{ id: g.id, ...shown, pose, children: g.children.flatMap((child) => asRemoved(child, view, childrenUnder)) }];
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
          const frame = above ? childFrame(view, above.shown, above.frame) : frameUnder(view, n.parent);
          readings.set(view, { shown: { ...shown, pose: snapshotPose(shown.pose) }, frame: frame === null ? null : snapshotPose(frame) });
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
      const listening = [...views()];
      if (listening.length && roots.size) {
        const main = listening[0]!;
        const parents = new Map<NodeId, NodeId | null>();
        for (const r of roots.values()) {
          const parent = reportParent(r, main);
          parents.set(r.id, parent);
          const up = parent === null ? undefined : gone.get(parent);
          if (up) up.children.push(r);
        }
        for (const view of listening) {
          const out: PoseRemoval<TPose, TNode>[] = [];
          for (const r of roots.values()) {
            const parent = parents.get(r.id) ?? null;
            if (parent !== null && gone.has(parent)) continue;
            const [removed] = asRemoved(r, view, frameUnder(view, parent));
            if (removed) out.push({ parent, ...removed, ...r.how });
          }
          reports.set(view, out);
        }
      }
      roots.clear();
      gone.clear();
      temporaryParents.clear();
      return reports;
    },
    held: () => roots.size > 0 || temporaryParents.size > 0,
  };
}
