import type { InsertBatch } from 'core/ops/create';
/**
 * What every scene-backed adapter shares: the writes an op applies through,
 * and the structural reads those ops need. `sceneToAdapter`,
 * `defaultCommitAdapter`, and `moveGestureAdapter` all build on it.
 *
 * It leaves out the pose and node-list reads, where the adapters differ on
 * purpose. The canvas adapter answers with what is shown: the effective pose,
 * visible layers only. An adapter ops commit through answers with what the
 * document holds, which is {@link documentReads}.
 */
import { createPart, getOwn } from '@weasel-js/registry';
import { dwarn } from '@weasel-js/routing';
import type { LayoutStrategy } from '../../../layout/types';
import { arrangedNoteOf, layoutWriterOf, withLayoutRestore } from '../layout/layoutWriters';
import { requireDocumentPose } from './scenePoseAdapter';
import { createNodeFnFields, insertedFns, recordedFns, type FnBearingNode, type NodeFnKeys } from '../nodeFields/nodeFnFields';
import { guardLifted } from '../sessions/lockGuard';
import { isPageStructure } from '../nodeState/nodeGates';
import { statedFields } from '../nodeFields/statedFields';
import { asNodeId, type LayoutMove, type Node, type Scene, type SetPoseOptions } from '../types';

/** The calls an op commits through: the scene's tree, read, and each field an op writes. */
export interface SceneMutators<TData, TLayer extends string, TPose> {
  insertNodes?(...args: Parameters<InsertBatch<Node<TData, TLayer, TPose>>>): void;
  getNode(id: string): Node<TData, TLayer, TPose> | undefined;
  getParent(id: string): string | null;
  /** Ordered children of `parentId`; `null` names the root siblings. */
  getChildren(parentId: string | null): string[];
  /** Every id removing `ids` takes: their subtrees and their dependents, less `keep` and what is reached only through it. */
  getRemovalClosure(ids: readonly string[], keep?: readonly string[]): string[];
  setPose(id: string, pose: TPose, options?: SetPoseOptions): void;
  /** What an arrange op writes through: `setPose`, reported as a layout write. */
  setLayoutPose(id: string, pose: TPose): void;
  /** What an arrange op tells of the containers it settled: the open edit's layouts leave them as they are. */
  noteArranged(ids: readonly string[]): void;
  setParent(id: string, parentId: string | null): void;
  /** Reorder one named child among its siblings, respecting its lock. */
  placeChild?(id: string, index: number): void;
  /** One undo step when called bare; inside a batch it joins that batch. */
  setChildOrder(parentId: string | null, ids: string[]): void;
  setData(id: string, data: TData): void;
  setLayer(id: string, layer: TLayer): void;
  /** What a `setDependsOn` op writes through. */
  setDependsOn(id: string, dependsOn: readonly string[] | 'children' | undefined): void;
  /** Restore captured layout state without scheduling another layout pass for those writes. */
  withLayoutRestore?(restore: () => void): void;
  /** Set a layout and report the poses it arranged before returning. */
  setLayoutWithMoves?(id: string, layout: LayoutStrategy<TPose> | string | null): readonly LayoutMove<TPose>[];
  setLayout(id: string, layout: LayoutStrategy<TPose> | string | null): void;
  /** The strategy `key` names in the scene's `registry.layout`. */
  resolveLayout(key: string): LayoutStrategy<TPose> | undefined;
  /** What a `setHidden` op writes through. */
  setHidden(id: string, hidden: boolean): void;
  /** What a `setLocked` op writes through. */
  setLocked(id: string, locked: boolean): void;
  removeNode(id: string): void;
  /** Remove `ids` and what they take, as one edit, leaving each node of `keep` untouched. Throws, changing nothing,
   *  where one of those sits under a node that goes. */
  removeNodes(ids: readonly string[], keep?: readonly string[], undoInsert?: boolean): void;
  /** The registry keys of the functions `ids` carry, one entry for each node that has any. */
  getFnKeys(ids: readonly string[]): NodeFnKeys[];
  /** Re-add `node` as it was, at sibling `index` when one is given. A function it lost to JSON is the one `fnKeys`
   *  names in the scene's registry. */
  insertNode(node: Node<TData, TLayer, TPose>, index?: number, fnKeys?: NodeFnKeys, parentId?: string | null): void;
}

/** A scene's function fields, for reading a node's keys and resolving them. A host's partial scene may have no registry. */
const fnFieldsIn = createPart((scene: Partial<Pick<Scene<unknown, string, unknown>, 'registry'>>) => createNodeFnFields(scene.registry ?? {}));

/** The children of `current` that keep their places when it becomes `target`: every locked one, and the most
 *  unlocked ones already in `target`'s relative order around them. `null` when two locked ones would have to
 *  trade places. */
export function stayingChildren(current: readonly string[], target: readonly string[], locked: (id: string) => boolean): Set<string> | null {
  const at = new Map(target.map((id, i) => [id, i]));
  const rank = current.map((id) => at.get(id)!);
  // The heaviest run of `current` whose target places rise, a locked child outweighing every unlocked one together.
  const weight = current.map((id) => (locked(id) ? current.length + 1 : 1));
  const best: number[] = [];
  const prev: number[] = [];
  let end = -1;
  for (let i = 0; i < current.length; i++) {
    best[i] = weight[i]!;
    prev[i] = -1;
    for (let j = 0; j < i; j++) {
      if (rank[j]! < rank[i]! && best[j]! + weight[i]! > best[i]!) {
        best[i] = best[j]! + weight[i]!;
        prev[i] = j;
      }
    }
    if (end < 0 || best[i]! > best[end]!) end = i;
  }
  const stay = new Set<string>();
  for (let i = end; i >= 0; i = prev[i]!) stay.add(current[i]!);
  return current.every((id) => stay.has(id) || !locked(id)) ? stay : null;
}

/** `SceneMutators.setChildOrder`: `ids` first, in that order, then the children it leaves out, in theirs. Moves only
 *  the children that have to move, so a locked sibling already in place is never edited. */
function setChildOrder<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  parentId: string | null,
  ids: readonly string[],
  getChildren: (parentId: string | null) => string[],
): void {
  const current = getChildren(parentId);
  const held = new Set(current);
  const seen = new Set<string>();
  for (const id of ids) {
    if (!held.has(id)) throw new Error(`Scene: setChildOrder names "${id}", which is not a child of ${parentId === null ? 'the roots' : `"${parentId}"`}`);
    if (seen.has(id)) throw new Error(`Scene: setChildOrder names "${id}" more than once`);
    seen.add(id);
  }
  const target = [...ids, ...current.filter((id) => !seen.has(id))];
  const locked = (id: string): boolean => scene.isLocked(asNodeId(id));
  const stay = stayingChildren(current, target, locked)
    // Locked children out of order have to move, which `reorder` refuses unless the lock guard is lifted. Asked of
    // each in place, where it moves nothing, so a refusal comes before anything is written.
    ?? stayingChildren(current, target, () => false)!;
  for (const id of current) if (!stay.has(id) && locked(id)) scene.reorder(asNodeId(id), current.indexOf(id));
  scene.batch('Reorder', () => {
    // Each child that moves goes right after the one before it in `target`, which is by then in place.
    for (let i = 0; i < target.length; i++) {
      const id = target[i]!;
      if (stay.has(id)) continue;
      const others = getChildren(parentId).filter((other) => other !== id);
      scene.reorder(asNodeId(id), i === 0 ? 0 : others.indexOf(target[i - 1]!) + 1);
    }
  });
}

/** The write-through calls ops commit by, each answered by `scene`. */
export function sceneMutators<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
): SceneMutators<TData, TLayer, TPose> {
  const getChildren = (parentId: string | null): string[] =>
    (parentId === null ? [...scene.roots] : [...scene.childrenOf(asNodeId(parentId))]);
  const adapter: SceneMutators<TData, TLayer, TPose> & {
    getLayoutKey(layout: LayoutStrategy<TPose>): string | undefined;
  } = {
    insertNodes: (entries, siblingIndex, fnKeys) => {
      if (!guardLifted(scene)) {
        const lockedLayers = new Set(scene.layers.filter((layer) => layer.locked).map((layer) => layer.id));
        for (const { node, parentId } of entries) {
          const parent = parentId === undefined ? node.parent : parentId;
          if (parent != null && scene.isLocked(asNodeId(parent))) throw new Error(`Scene: cannot add under locked node "${parent}"`);
          if (!isPageStructure(node) && lockedLayers.has(node.layer)) throw new Error(`Scene: cannot add to locked layer "${node.layer}"`);
        }
      }
      scene.batch('Insert', () => {
        for (const entry of entries) {
          const index = siblingIndex(entry.node.id), keys = fnKeys(entry.node.id);
          scene.unlocked(() => adapter.insertNode(entry.node, index, keys, entry.parentId));
        }
      });
    },
    getNode: (id) => scene.get(asNodeId(id)),
    getParent: (id) => scene.get(asNodeId(id))?.parent ?? null,
    getChildren,
    getRemovalClosure: (ids, keep) => [...scene.removalClosure(ids.map(asNodeId), keep && { keep: keep.map(asNodeId) })],
    setPose: (id, pose, options) => scene.setPose(asNodeId(id), pose, options),
    setLayoutPose: (id, pose) => layoutWriterOf(scene)(id, pose),
    withLayoutRestore: (restore) => withLayoutRestore(scene, restore),
    noteArranged: arrangedNoteOf(scene),
    setParent: (id, parentId) => scene.move(asNodeId(id), parentId == null ? null : asNodeId(parentId)),
    placeChild: (id, index) => scene.reorder(asNodeId(id), index),
    setChildOrder: (parentId, ids) => setChildOrder(scene, parentId, ids, getChildren),
    setData: (id, data) => scene.update(asNodeId(id), { data }),
    setLayer: (id, layer) => scene.setLayer(asNodeId(id), layer),
    setDependsOn: (id, dependsOn) =>
      scene.setDependsOn(asNodeId(id), Array.isArray(dependsOn) ? dependsOn.map(asNodeId) : dependsOn as 'children' | undefined),
    setLayout: (id, layout) => scene.setLayout(asNodeId(id), layout),
    setLayoutWithMoves(id, layout) {
      const changed: LayoutMove<TPose>[] = [];
      const off = scene.onReflow((moves) => { for (const move of moves) changed.push(move); });
      try {
        scene.setLayout(asNodeId(id), layout);
        return changed;
      } finally {
        off();
      }
    },
    resolveLayout: (key) => (scene.registry.layout ? getOwn(scene.registry.layout, key) : undefined),
    getLayoutKey: (layout) => Object.entries(scene.registry.layout ?? {}).find(([, strategy]) => strategy === layout)?.[0],
    setHidden: (id, hidden) => scene.setHidden(asNodeId(id), hidden),
    setLocked: (id, locked) => scene.setLocked(asNodeId(id), locked),
    removeNode: (id) => scene.remove(asNodeId(id)),
    removeNodes: (ids, keep, undoInsert) => {
      const remove = () => scene.removeMany(ids.map(asNodeId), keep && { keep: keep.map(asNodeId) });
      if (undoInsert) scene.unlocked(remove);
      else remove();
    },
    getFnKeys: (ids) => ids.flatMap((id) => {
      const node = scene.get(asNodeId(id));
      const keys = node ? recordedFns(fnFieldsIn(scene as never), node as unknown as FnBearingNode) : {};
      return Object.keys(keys).length > 0 ? [{ id, ...keys }] : [];
    }),
    insertNode: (node, index, fnKeys, parentId) => {
      const parent = parentId === undefined ? node.parent : parentId === null ? null : asNodeId(parentId);
      scene.add({
        kind: node.kind,
        layer: node.layer,
        pose: node.pose,
        data: node.data,
        id: node.id,
        ...(index !== undefined ? { index } : {}),
        ...(parent != null ? { parent } : {}),
        // Derivation travels with the node, or undo of a delete brings an
        // edge back as a static path that never follows its endpoints again.
        ...(node.dependsOn !== undefined ? { dependsOn: node.dependsOn } : {}),
        ...statedFields(node),
        ...insertedFns(fnFieldsIn(scene as never), node, fnKeys, dwarn),
      });
    },
  };
  return adapter;
}

/** The pose and node-list reads of an adapter ops commit through: the document,
 *  whatever a gesture is showing and whichever layers are hidden. */
export function documentReads<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
): { getPose(id: string): TPose; getNodes(): Node<TData, TLayer, TPose>[] } {
  return {
    getPose: (id) => requireDocumentPose(scene, id),
    getNodes: () => [...scene.renderOrderNodes()],
  };
}
