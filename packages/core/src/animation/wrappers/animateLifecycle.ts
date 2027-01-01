import type { InsertBatch } from 'core/ops/create';
import type { NodeFnKeys } from 'core/scene/nodeFields/nodeFnFields';
import type { PoseAnimationAdapter } from '../poseHelpers';
import { createEntrances } from './entrances';
import { createExits } from './exits';
import { setPoseInstant } from './instantPose';
import { overlayAdapter } from './overlayAdapter';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { Animator, KeyEasing } from '@weasel-js/animator';

/** How nodes enter and leave. `enterFrom` derives the pose a new node starts
 *  at, given where it belongs; `exitTo` derives the pose a departing node
 *  animates to before it is actually removed. Omit either to leave that
 *  transition instant. */
export interface LifecycleAnimation<TPose> {
  /** Pose to animate the new object FROM at insert. */
  enterFrom?: (final: TPose) => TPose;
  /** Pose to animate the existing object TO at remove. */
  exitTo?: (current: TPose) => TPose;
  /** Default: 200ms, or none under `prefers-reduced-motion`. */
  ms?: number;
  easing?: KeyEasing;
  geometry?: PoseDescriptor<TPose>;
}

/** The part of an adapter `animateLifecycle` reads and wraps. The adapter `sceneToAdapter` and
 *  `useSceneAdapter` build is one. */
export interface LifecycleAdapter<TNode extends { id: string }, TPose> extends PoseAnimationAdapter<TPose> {
  withInsertBatch?: InsertBatch<TNode>;
  insertNode(node: TNode, index?: number, fnKeys?: NodeFnKeys, parentId?: string | null): void;
  removeNode(id: string): void;
  /** Remove `ids` and what they take, leaving each node of `keep` untouched. Wrapped where the adapter has it. */
  removeNodes?(ids: readonly string[], keep?: readonly string[], undoInsert?: boolean): void;
  /**
   * Optional. A token for the node `id` names now: the same for as long as the node stays, whatever edits it takes,
   * different each time the id enters the document again, and `undefined` while nothing has it. `Scene.incarnation`
   * is one. With it, an exit ends when its node goes some other way (an undo, a direct removal), and a node put back
   * under that id is left alone. Without it, the exit still ends by removing whatever the id then names.
   */
  incarnation?(id: string): unknown;
}

/** Wrap an adapter so inserts and removals animate — the scene-graph
 *  equivalent of CSS enter/leave transitions. The result is the adapter it
 *  was given, with `insertNode`, `removeNode`, `removeNodes`, and `setPose` replaced, and
 *  `getNode`, where it has one, answering nothing for a node that is leaving
 *  or that its removal will take.
 *
 *  On an adapter with `poseTarget` an exit is only shown: the document holds the
 *  node's own pose until it goes. Elsewhere both are written each frame, a removal
 *  puts the node's own pose back first, and a `setPose` ends an entrance. */
export function animateLifecycle<
  TNode extends { id: string },
  TPose,
  A extends LifecycleAdapter<TNode, TPose> = LifecycleAdapter<TNode, TPose>,
>(
  adapter: A & LifecycleAdapter<TNode, TPose>,
  animator: Animator,
  opts: LifecycleAnimation<TPose>,
): A {
  const entrances = createEntrances(adapter, animator, opts);
  const exits = createExits(adapter, animator, opts);

  // The document still holds a leaving node until its exit ends, but its removal is done: read through `getNode`, it
  // and everything its removal takes are gone, so an undo puts them back rather than finding them present.
  // `getNodes`, `getPose` and `poseTarget` still answer for them, since they draw the exit.
  const getNode = (adapter as { getNode?: (id: string) => TNode | undefined }).getNode;
  const reads = typeof getNode === 'function'
    ? { getNode: (id: string) => (exits.holder(id) === undefined ? getNode.call(adapter, id) : undefined) }
    : {};

  /** End `id`'s entrance, with its own pose in the document. */
  const settle = (id: string): void => {
    const entrance = entrances.written(id);
    entrances.end(id);
    if (entrance) setPoseInstant(adapter, id, entrance.final);
  };

  const { exitTo } = opts;
  const removals = typeof adapter.removeNodes !== 'function' ? {} : {
    removeNodes(ids: readonly string[], keep?: readonly string[], undoInsert?: boolean): void {
      if (undoInsert) {
        adapter.removeNodes!(ids, keep, true);
        ids.forEach((id) => entrances.end(id));
        return;
      }
      if (!exitTo) {
        ids.forEach(settle);
        adapter.removeNodes!(ids, keep);
        return;
      }
      // One leaving already, or that another's exit takes, goes with it.
      for (const id of ids) if (exits.holder(id) === undefined) exits.start(id, exitTo, entrances.written(id), keep);
    },
  };

  let pendingEntrances: string[] | undefined;
  const batch: { withInsertBatch?: InsertBatch<TNode> } = adapter.withInsertBatch ? {
    withInsertBatch(entries, insert) {
      const pending: string[] = [];
      const outer = pendingEntrances;
      pendingEntrances = pending;
      try {
        adapter.withInsertBatch!(entries, insert);
      } finally {
        pendingEntrances = outer;
      }
      for (const id of pending) {
        if (outer) outer.push(id);
        else if (opts.enterFrom) entrances.start(id, opts.enterFrom);
      }
    },
  } : {};
  return overlayAdapter(adapter, {
    ...batch,
    ...reads,
    ...removals,
    insertNode(object: TNode, index?: number, fnKeys?: NodeFnKeys, parentId?: string | null): void {
      // A node back before its exit ended replaces the one leaving, which the adapter still holds; so does one its
      // removal takes, which can be put back ahead of the leaving node itself.
      exits.hasten(exits.holder(object.id) ?? object.id);
      if (parentId !== undefined) adapter.insertNode(object, index, fnKeys, parentId);
      else if (fnKeys) adapter.insertNode(object, index, fnKeys);
      else adapter.insertNode(object, index);
      entrances.end(object.id);
      if (pendingEntrances) pendingEntrances.push(object.id);
      else if (opts.enterFrom) entrances.start(object.id, opts.enterFrom);
    },
    removeNode(id: string): void {
      if (exitTo) {
        exits.start(id, exitTo, entrances.written(id));
        return;
      }
      settle(id);
      adapter.removeNode(id);
    },
    setPose(id: string, pose: TPose): void {
      // An entrance written frame by frame would write over it, and end at the pose it replaces.
      entrances.end(id);
      adapter.setPose(id, pose);
    },
  });
}
