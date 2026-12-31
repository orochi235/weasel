/**
 * The kit's own op kinds: `kit:add`, `kit:remove`, `kit:setPose`, and the
 * rest. They are registered like any other op; the scene's mutation methods
 * build serializable payloads and route through the same log and replay
 * machinery a consumer's ops do.
 */
import type { UnitScope } from '@weasel-js/quantity';
import type { PageInfo, PageRunInfo } from '../../pages/pageNodes';
import { dwarn, type NodeId } from '@weasel-js/routing';
import type { LayoutStrategy } from '../../../layout/types';
import { registerLayerOps } from '../layers/layerOps';
import { restoreFn, type FnBearingNode, type NodeFnField, type RecordedFn } from '../nodeFields/nodeFnFields';
import { own } from '../store/owned';
import { registerSpecShape } from '../nodeFields/specShape';
import type { NodeLod } from '../nodeState/nodeLod';
import { statedFields } from '../nodeFields/statedFields';
import type { createNodeStore } from '../nodeState/nodeStore';
import type { MutableNode } from '../nodeTypes';
import type { MutableLayerRecord } from '../layers/layerTypes';
import type { Node, NodeClip, RegisteredOp } from '../types';

/**
 * Snapshot of every node a removal deletes, so revert restores it exactly.
 *
 * A cascade unlinks several disjoint subtrees, not one, so `detached` names
 * each node the tree has to re-link; everything else in `nodes` has a parent
 * that is also going and rides back in that parent's cloned `children`.
 * Entries are sorted by ascending sibling index — globally rather than
 * per-parent, because only same-parent order constrains re-insertion and
 * entries under different parents never interact.
 */
export interface RemoveSnapshot<TData, TLayer extends string, TPose> {
  nodes: Node<TData, TLayer, TPose>[];
  detached: { id: NodeId; parent: NodeId | null; index: number }[];
  /** What is recorded of the function-valued fields on `nodes`. The functions
   *  themselves do not survive a persisted history, so revert re-resolves
   *  them the way `kit:add` does. */
  fnKeys?: ({ id: NodeId } & Record<string, RecordedFn | undefined>)[];
  /** The nodes left in place that depend on one of `nodes`, which a replay expects to leave too. */
  dependedBy?: readonly NodeId[];
}

/** What a `kit:setLayout` op carries: the container, and each side's layout as it is recorded. */
export interface SetLayoutPayload { id: NodeId; fromKey?: RecordedFn; toKey?: RecordedFn }

/** What the op table needs from the scene it mutates. */
export interface KitOpsEnv<TData, TLayer extends string, TPose> {
  state: {
    nodes: Map<NodeId, MutableNode<TData, TLayer, TPose>>;
    layers: MutableLayerRecord<TLayer>[];
  };
  register(kind: string, handler: RegisteredOp<unknown>): void;
  store: ReturnType<typeof createNodeStore<TData, TLayer, TPose>>;
  requireLayerIndex(layer: TLayer): number;
  rebuildLayerIndex(): void;
  invalidateOrder(): void;
  fnFields: readonly NodeFnField[];
  /** Drop from the selection whatever a lock or a hide just put out of
   *  reach, and the ids in `gone`. */
  narrowSelection(gone?: ReadonlySet<NodeId>): void;
  /** Drop the pose override and scroll offset of a node that is about to
   *  leave the scene: ids are reusable, and one left behind would attach
   *  itself to whatever is added under that id next. */
  forgetViewState(id: NodeId, removed: object): void;
  /** See `LockGuard.noteWritten`. */
  noteWritten(node: Node<TData, TLayer, TPose>): void;
}

/** Move a node from under `left` to `joined` at `index`, for `kit:move` either way. */
function movesNode<TData, TLayer extends string, TPose>(env: KitOpsEnv<TData, TLayer, TPose>) {
  const { detach, attach, invalidateChildDerivedFrom, fieldWritten, requireNode } = env.store;
  return (id: NodeId, left: NodeId | null, joined: NodeId | null, index: number): void => {
    // Checked before anything moves: an op that throws partway is never logged, so nothing would take it back.
    if (joined !== null) requireNode(joined);
    detach(id);
    attach(id, joined, index);
    // Both ends: the container it left no longer hugs it, and the one it
    // joined now does.
    invalidateChildDerivedFrom(left);
    fieldWritten(id);
    // Moved under a selected node, it is held by that node now.
    if (left !== joined) env.narrowSelection();
  };
}

/** `kit:setLayer`. Onto a hidden layer, the node is out of the selection's reach. */
function registerSetLayer<TData, TLayer extends string, TPose>(env: KitOpsEnv<TData, TLayer, TPose>): void {
  const { requireNode, fieldWritten } = env.store;
  const place = (id: NodeId, layer: TLayer): void => {
    requireNode(id).layer = layer;
    env.invalidateOrder();
    fieldWritten(id);
  };
  env.register('kit:setLayer', {
    apply: (p) => {
      const { id, to } = p as { id: NodeId; to: TLayer };
      env.requireLayerIndex(to);
      place(id, to);
      env.narrowSelection();
    },
    revert: (p) => {
      const { id, from } = p as { id: NodeId; from: TLayer };
      env.requireLayerIndex(from);
      place(id, from);
      env.narrowSelection();
    },
  });
}

/** Register every kit op kind. Answers with the table a live `kit:setLayout`
 *  payload's strategies are kept in, which `scene.setLayout` fills. */
export function registerKitOps<TData, TLayer extends string, TPose>(
  env: KitOpsEnv<TData, TLayer, TPose>,
): {
  layoutRefs: WeakMap<object, { from: LayoutStrategy<TPose> | null; to: LayoutStrategy<TPose> | null }>;
} {
  const { invalidateDependents, retarget, requireNode } = env.store;
  const registerKitOp = kitOpRegistrar(env);
  const relocate = movesNode(env);

  registerAdd(env);
  registerRemove(env);
  registerSpecShape(env);

  registerKitOp<{ id: NodeId; from: TPose; to: TPose }>('kit:setPose', {
    apply: (p) => {
      requireNode(p.id).pose = own(p.to);
      invalidateDependents(p.id);
    },
    revert: (p) => {
      requireNode(p.id).pose = own(p.from);
      invalidateDependents(p.id);
    },
  });

  // A derivation is handed its dependencies' nodes, not only their poses, so a
  // connector reading `data` or `layer` goes stale on these two exactly as it
  // does on a move.
  registerKitOp<{ id: NodeId; from: TData; to: TData }>('kit:setData', {
    apply: (p) => {
      requireNode(p.id).data = own(p.to);
      invalidateDependents(p.id);
    },
    revert: (p) => {
      requireNode(p.id).data = own(p.from);
      invalidateDependents(p.id);
    },
  });

  registerSetLayer(env);

  registerKitOp<{
    id: NodeId;
    from: Node<TData, TLayer, TPose>['dependsOn'];
    to: Node<TData, TLayer, TPose>['dependsOn'];
  }>('kit:setDependsOn', {
    apply: (p) => { retarget(p.id, p.to); },
    revert: (p) => { retarget(p.id, p.from); },
  });

  const layoutRefs = registerSetLayout(env);

  registerKitOp<{
    id: NodeId; fromParent: NodeId | null; fromIndex: number;
    toParent: NodeId | null; toIndex: number;
  }>('kit:move', {
    apply: (p) => relocate(p.id, p.fromParent, p.toParent, p.toIndex),
    revert: (p) => relocate(p.id, p.toParent, p.fromParent, p.fromIndex),
  });

  registerLayerOps(env);

  return { layoutRefs };
}

/** `env.register`, typed by the payload each kit op carries. */
function kitOpRegistrar(env: { register(kind: string, handler: RegisteredOp<unknown>): void }) {
  return <P>(kind: string, handler: RegisteredOp<P>): void => {
    env.register(kind, handler as RegisteredOp<unknown>);
  };
}

/** `kit:add`, and its revert, which takes the node back out. */
function registerAdd<TData, TLayer extends string, TPose>(env: KitOpsEnv<TData, TLayer, TPose>): void {
  const { state, fnFields } = env;
  const {
    dependents, childDerived, invalidateDependents, invalidateChildDerivedFrom, trackChildDerived,
    detach, attach, addedFns, requireNode,
  } = env.store;
  kitOpRegistrar(env)<{
    id: NodeId; kind: 'mark' | 'group'; layer: TLayer; pose: TPose; data: TData;
    parent: NodeId | null; index: number;
    dependsOn?: readonly NodeId[] | 'children';
    pickable?: boolean; hidden?: boolean; locked?: boolean;
    units?: UnitScope; clip?: NodeClip; consumesChildren?: boolean; page?: PageInfo; pageRun?: PageRunInfo; lod?: NodeLod;
  } & Record<string, unknown>>('kit:add', {
    apply: (p) => {
      if (state.nodes.has(p.id)) {
        throw new Error(`Scene: id collision on "${p.id}"`);
      }
      if (p.parent !== null) requireNode(p.parent);
      const node = {
        kind: p.kind, id: p.id, layer: p.layer, pose: own(p.pose), data: own(p.data), parent: p.parent,
      } as MutableNode<TData, TLayer, TPose>;
      state.nodes.set(p.id, node);
      attach(p.id, p.parent, p.index);
      if (p.dependsOn !== undefined) node.dependsOn = own(p.dependsOn);
      Object.assign(node, statedFields(p, own));
      env.noteWritten(node);
      dependents.add(p.id, p.dependsOn === 'children' ? [] : p.dependsOn ?? []);
      trackChildDerived(p.id, p.dependsOn);
      // Two ways a function field comes back. Redo of a live add reads
      // what `scene.add` attached, since it replays the op without a spec.
      // A restored history has only what the payload records of it.
      const target = node as unknown as FnBearingNode;
      const attached = addedFns.get(p);
      for (const field of fnFields) {
        const fn = attached?.get(field);
        if (fn !== undefined) {
          field.write(target, fn);
          continue;
        }
        const key = p[field.spec.opKey] as RecordedFn | undefined;
        if (key !== undefined) restoreFn(field, target, key, 'kit:add', dwarn);
      }
      invalidateDependents(p.id);
    },
    revert: (p) => {
      detach(p.id);
      env.forgetViewState(p.id, requireNode(p.id));
      state.nodes.delete(p.id);
      env.narrowSelection(new Set([p.id]));
      dependents.remove(p.id);
      childDerived.delete(p.id);
      invalidateChildDerivedFrom(p.parent);
      invalidateDependents(p.id);
    },
  });
}

/** `kit:remove`, whose revert restores every node its snapshot took. Most
 *  removals take every dependent; one told to keep some leaves them deriving
 *  from a node that is gone, so both halves invalidate what is left. */
function registerRemove<TData, TLayer extends string, TPose>(env: KitOpsEnv<TData, TLayer, TPose>): void {
  const { state } = env;
  const {
    dependents, childDerived, invalidateDependentsOf, invalidateChildDerivedFrom, trackChildDerived, detach, attach,
    restoreNodeFunctions, requireNode,
  } = env.store;
  kitOpRegistrar(env)<RemoveSnapshot<TData, TLayer, TPose>>('kit:remove', {
    apply: (p) => {
      for (const d of p.detached) requireNode(d.id);
      for (const d of p.detached) detach(d.id);
      for (const n of p.nodes) {
        env.forgetViewState(n.id, requireNode(n.id));
        state.nodes.delete(n.id);
        dependents.remove(n.id);
        childDerived.delete(n.id);
      }
      // A `dependsOn: 'children'` container the removal did not take is now
      // hugging a smaller set.
      for (const d of p.detached) invalidateChildDerivedFrom(d.parent);
      const gone = new Set(p.nodes.map((n) => n.id));
      invalidateDependentsOf(gone);
      env.narrowSelection(gone);
    },
    revert: (p) => {
      for (const n of p.nodes) if (state.nodes.has(n.id)) throw new Error(`Scene: id collision on "${n.id}"`);
      for (const d of p.detached) if (d.parent !== null && !p.nodes.some((n) => n.id === d.parent)) requireNode(d.parent);
      const keys = p.fnKeys && new Map(p.fnKeys.map((k) => [k.id, k]));
      // Order-independent: every clone carries its own parent and children.
      for (const n of p.nodes) {
        const clone = (n.children ? { ...n, children: [...n.children] } : { ...n }) as MutableNode<TData, TLayer, TPose>;
        own(clone.pose);
        own(clone.data);
        restoreNodeFunctions(clone, keys?.get(n.id), p);
        state.nodes.set(n.id, clone);
        env.noteWritten(clone);
        dependents.add(n.id, clone.dependsOn === 'children' ? [] : clone.dependsOn ?? []);
        trackChildDerived(n.id, clone.dependsOn);
      }
      for (const d of p.detached) attach(d.id, d.parent, d.index);
      for (const d of p.detached) invalidateChildDerivedFrom(d.parent);
      invalidateDependentsOf(p.nodes.map((n) => n.id));
    },
  });
}

/** `kit:setLayout`. Answers with the strategies each live payload swaps
 *  between; a payload replayed from a persisted history has none, and
 *  resolves its keys. */
function registerSetLayout<TData, TLayer extends string, TPose>(
  env: KitOpsEnv<TData, TLayer, TPose>,
): WeakMap<object, { from: LayoutStrategy<TPose> | null; to: LayoutStrategy<TPose> | null }> {
  const { fnFields } = env;
  const { requireNode, fieldWritten } = env.store;
  const layoutRefs = new WeakMap<object, { from: LayoutStrategy<TPose> | null; to: LayoutStrategy<TPose> | null }>();
  function placeLayout(p: SetLayoutPayload, side: 'from' | 'to'): void {
    const node = requireNode(p.id) as unknown as FnBearingNode;
    const field = fnFields.find((f) => f.spec.field === 'layout')!;
    const live = layoutRefs.get(p);
    const key = side === 'from' ? p.fromKey : p.toKey;
    if (live === undefined && key !== undefined) {
      delete node.layout;
      restoreFn(field, node, key, 'kit:setLayout', dwarn);
      return;
    }
    const layout = live?.[side] ?? null;
    if (layout === null) delete node.layout;
    else field.write(node, layout);
  }
  kitOpRegistrar(env)<SetLayoutPayload>('kit:setLayout', {
    apply: (p) => { placeLayout(p, 'to'); fieldWritten(p.id); },
    revert: (p) => { placeLayout(p, 'from'); fieldWritten(p.id); },
  });
  return layoutRefs;
}
