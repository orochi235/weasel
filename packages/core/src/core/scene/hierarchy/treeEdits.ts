/**
 * The scene's edits to its tree: adding and removing nodes, reparenting, and
 * reordering siblings. Each checks its arguments, then records one kit op.
 */
import type { ArrivalWindow } from '../layout/arrivalWindow';
import type { RemoveSnapshot } from '../ops/kitOps';
import type { createLayerStack } from '../layers/layerStack';
import type { LockGuard } from '../sessions/lockGuard';
import { recordedFns, type FnBearingNode, type NodeFnField } from '../nodeFields/nodeFnFields';
import type { createNodeStore } from '../nodeState/nodeStore';
import type { Recorder } from '../undoRecording/recorder';
import { SceneMembershipError } from '../undo/staleReplay';
import { statedFields } from '../nodeFields/statedFields';
import { slotIndex } from './treeOrder';
import { parentMisfit } from './treeRules';
import { isPageStructure } from '../nodeState/nodeGates';
import { refuseNestedPageRun, refusePageRunOrigin, refuseTiltedPage } from '../layers/uprightPages';
import type { AddNodeSpec, Node, NodeId, RemoveOptions, Scene } from '../types';

export interface TreeEditsEnv<TData, TLayer extends string, TPose> {
  nodes: ReadonlyMap<NodeId, Node<TData, TLayer, TPose>>;
  generateId(): NodeId;
  store: Pick<
    ReturnType<typeof createNodeStore<TData, TLayer, TPose>>,
    'requireNode' | 'siblingsOf' | 'removalClosure' | 'stageNodeFunctions' | 'noteLiveRemove' | 'dependents'
  >;
  locks: Pick<LockGuard<TLayer>, 'refuse' | 'refuseLayer' | 'lifted'>;
  layers: Pick<ReturnType<typeof createLayerStack<TLayer>>, 'requireLayerIndex' | 'assertSubtreeLayer'>;
  fnFields: readonly NodeFnField[];
  /** Run a registered op without recording it. */
  runOp(kind: string, payload: unknown): void;
  recorder: Pick<Recorder, 'record' | 'edit'>;
  arrivals: Pick<ArrivalWindow<TPose>, 'noteArrival' | 'noteDeparture' | 'noteChange'>;
}

export type ConstructionSpec<TData, TLayer extends string, TPose> = AddNodeSpec<TData, TLayer, TPose> & { id: NodeId };

export interface TreeEdits<TData, TLayer extends string, TPose>
  extends Pick<Scene<TData, TLayer, TPose>, 'add' | 'remove' | 'removalClosure' | 'removeMany' | 'move' | 'reorder'> {
  /** Place nodes as the document a scene starts from, or is loaded with:
   *  nothing is recorded, and no lock refuses. Specs list parents before
   *  children, the order `toJSON()` emits. */
  construct(specs: readonly ConstructionSpec<TData, TLayer, TPose>[]): void;
}

/** Whether `id` would land back where it is among `siblings`, which hold it, placed at `index`
 *  once taken out: the end when `index` is omitted, clamped to the ends as `kit:move` places it. */
function staysPut(siblings: readonly NodeId[], id: NodeId, index: number | undefined): boolean {
  const last = siblings.length - 1;
  return siblings.indexOf(id) === slotIndex(index ?? last, last);
}


/** `mint`, passing over any id `taken` already holds: a document and history reloaded into a new session keep the ids
 *  the last session minted, and a generator restarted with the session can mint them again. */
export function freshIds(mint: () => NodeId, taken: (id: NodeId) => boolean): () => NodeId {
  return () => {
    // Only a stuck generator repeats itself; one that keeps giving new ids passes the finite taken set.
    const seen = new Set<NodeId>();
    for (let repeats = 0; repeats < 1000;) {
      const id = mint();
      if (!taken(id)) return id;
      if (seen.has(id)) repeats++;
      else seen.add(id);
    }
    throw new Error('scene: generateId keeps giving ids the scene already holds');
  };
}

export function assignConstructionIds<TData, TLayer extends string, TPose>(
  specs: readonly AddNodeSpec<TData, TLayer, TPose>[],
  generate: () => NodeId,
): ConstructionSpec<TData, TLayer, TPose>[] {
  const minted = new Set<NodeId>();
  const mint = mintingAround(specs, freshIds(generate, (id) => minted.has(id)));
  return specs.map((spec) => {
    if (spec.id !== undefined) return spec as ConstructionSpec<TData, TLayer, TPose>;
    const id = mint();
    minted.add(id);
    return { ...spec, id };
  });
}

/** `generate`, passing over the ids `specs` state: a list built at once holds every id it names, so an id-less node
 *  early in it must not take one a node later in it states. Each stated id can turn away at most one minted id from a
 *  generator that keeps giving new ones, so that many tries settle it. */
function mintingAround(specs: readonly { id?: NodeId | undefined }[], generate: () => NodeId): () => NodeId {
  const stated = new Set<NodeId>();
  for (const spec of specs) if (spec.id !== undefined) stated.add(spec.id);
  if (stated.size === 0) return generate;
  return () => {
    let id = generate();
    for (let tries = stated.size; tries > 0 && stated.has(id); tries--) id = generate();
    if (stated.has(id)) throw new Error(`Scene: generateId keeps giving "${id}", an id a node in the same list states`);
    return id;
  };
}

/** What `kit:remove` carries for the nodes `ids`, read before any of them
 *  goes. Throws on an id that is not in the scene. */
function removeSnapshot<TData, TLayer extends string, TPose>(
  ids: readonly NodeId[],
  removing: ReadonlySet<NodeId>,
  store: Pick<TreeEditsEnv<TData, TLayer, TPose>['store'], 'requireNode' | 'siblingsOf'>,
  fnFields: readonly NodeFnField[],
): RemoveSnapshot<TData, TLayer, TPose> {
  const nodes: Node<TData, TLayer, TPose>[] = ids.map((nid) => {
    const n = store.requireNode(nid);
    return n.children ? { ...n, children: [...n.children] } : { ...n };
  });
  // The rest is reachable through a snapshotted parent's cloned `children`.
  const detached = nodes
    .filter((n) => n.parent === null || !removing.has(n.parent))
    .map((n) => ({ id: n.id, parent: n.parent, index: store.siblingsOf(n.parent).indexOf(n.id) }))
    .sort((l, r) => l.index - r.index);
  const fnKeys = nodes.flatMap((n) => {
    const keys = recordedFns(fnFields, n as unknown as FnBearingNode);
    return Object.keys(keys).length === 0 ? [] : [{ id: n.id, ...keys }];
  });
  return { nodes, detached, ...(fnKeys.length > 0 ? { fnKeys } : {}) };
}

/** The nodes a removal leaves that depend on one it takes. Throws where it would leave a child of one. */
function leftBehind(
  ids: readonly NodeId[],
  removing: ReadonlySet<NodeId>,
  store: Pick<TreeEditsEnv<unknown, string, unknown>['store'], 'requireNode' | 'dependents'>,
): NodeId[] {
  const left = new Set<NodeId>();
  for (const nid of ids) {
    const child = store.requireNode(nid).children?.find((c) => !removing.has(c));
    if (child !== undefined) throw new Error(`Scene: cannot remove node "${nid}" and leave its child "${child}"`);
    for (const d of store.dependents.dependentsOf(nid)) if (!removing.has(d)) left.add(d);
  }
  return [...left];
}

export function createTreeEdits<TData, TLayer extends string, TPose>(
  env: TreeEditsEnv<TData, TLayer, TPose>,
): TreeEdits<TData, TLayer, TPose> {
  const { nodes, fnFields } = env;
  const { requireNode, siblingsOf, removalClosure, stageNodeFunctions } = env.store;
  const { refuse, refuseLayer } = env.locks;
  const { requireLayerIndex, assertSubtreeLayer } = env.layers;
  const { record, edit } = env.recorder;
  const { noteArrival, noteDeparture, noteChange } = env.arrivals;
  const ruleReads = { node: (id: string) => nodes.get(id as NodeId), layerIndex: requireLayerIndex };

  /** Check that `spec` can be placed, and answer with the `kit:add` payload
   *  that places it. Throws on an id collision, an unknown layer, a locked
   *  one (unless `spec` is a page or the page run, which ignore layer locks),
   *  a locked parent, a layer below the parent's, and page structure with a turned pose (`uprightPages`). */
  function addPayload(spec: AddNodeSpec<TData, TLayer, TPose>) {
    const id = spec.id ?? env.generateId();
    if (nodes.has(id)) throw new SceneMembershipError(`Scene: id collision on "${id}"`);
    requireLayerIndex(spec.layer);
    refusePageRunOrigin('add', spec.pageRun);
    refuseTiltedPage('add', id, spec.pose, spec);
    if (!isPageStructure(spec)) refuseLayer(spec.layer, 'add to');
    const parent = spec.parent ?? null;
    refuseNestedPageRun('add', id, parent, spec.pageRun);
    if (parent !== null) {
      const p = requireNode(parent);
      assertSubtreeLayer(spec.id, spec.layer, parent, p.layer);
      refuse(parent, 'add under');
    }
    const payload: {
      id: NodeId; kind: 'mark' | 'group'; layer: TLayer; pose: TPose; data: TData;
      parent: NodeId | null; index: number; dependsOn?: AddNodeSpec<TData, TLayer, TPose>['dependsOn'];
      dependedBy?: readonly NodeId[];
    } = {
      id, kind: spec.kind, layer: spec.layer, pose: spec.pose, data: spec.data,
      parent, index: slotIndex(spec.index ?? Infinity, siblingsOf(parent).length),
    };
    if (spec.dependsOn !== undefined) {
      payload.dependsOn = spec.dependsOn === 'children' ? spec.dependsOn : [...spec.dependsOn];
    }
    // The nodes already naming `id` ahead of it, so undo can tell them from a dependent an untracked edit gave it.
    const ahead = [...env.store.dependents.dependentsOf(id)];
    if (ahead.length > 0) payload.dependedBy = ahead;
    // Assigned rather than spread into the literal: a spread after named fields is V8's slow clone.
    return Object.assign(payload, statedFields(spec), recordedFns(fnFields, spec as unknown as FnBearingNode));
  }

  function removeMany(rootIds: readonly NodeId[], options?: RemoveOptions): void {
    if (rootIds.length === 0) return;
    // Every id resolves against the pre-removal tree, so an id another one
    // cascades away is absorbed rather than being a second, failing removal.
    const { ids, removing } = removalClosure(rootIds, options?.keep && new Set(options.keep));
    if (ids.length === 0) return;
    const dependedBy = options?.keep ? leftBehind(ids, removing, env.store) : [];
    for (const nid of ids) refuse(nid, 'remove');
    const payload = removeSnapshot(ids, removing, env.store, fnFields);
    if (dependedBy.length > 0) payload.dependedBy = dependedBy;
    env.store.noteLiveRemove(payload);
    const { detached } = payload;
    edit('remove', detached.some((d) => d.parent !== null), () => {
      for (const d of detached) noteDeparture(d.id, d.parent, null);
      record('kit:remove', payload, 'remove');
    });
  }

  return {
    construct(specs) {
      env.locks.lifted(() => {
        for (const spec of specs) {
          const payload = addPayload(spec);
          stageNodeFunctions(spec, payload);
          env.runOp('kit:add', payload);
        }
      });
    },

    add(spec) {
      const payload = addPayload(spec);
      stageNodeFunctions(spec, payload);
      const label = `add ${spec.kind}`;
      return edit(label, payload.parent !== null, () => {
        noteArrival(payload.id, payload.parent, null);
        record('kit:add', payload, label);
        return payload.id;
      });
    },

    remove: (id) => removeMany([id]),

    removalClosure: (rootIds, options) => removalClosure(rootIds, options?.keep && new Set(options.keep)).ids,

    removeMany,

    move(id, parent, index) {
      const node = requireNode(id);
      refuse(id, 'move');
      refuseNestedPageRun('move', id, parent, node.pageRun);
      if (parent !== null) {
        refuse(parent, 'move nodes into');
        switch (parentMisfit(ruleReads, id, node.layer, parent)) {
          case 'missing': requireNode(parent); break;
          case 'sinks': assertSubtreeLayer(id, node.layer, parent, requireNode(parent).layer); break;
          case 'self': throw new Error('Scene: cannot parent a node to itself');
          case 'descendant': throw new Error('Scene: cannot parent a node to its own descendant');
        }
      }
      const fromParent = node.parent;
      if (parent === fromParent && staysPut(siblingsOf(parent), id, index)) return;
      edit('move', parent !== null || fromParent !== null, () => {
        const fromIndex = siblingsOf(fromParent).indexOf(id);
        const toIndex = slotIndex(index ?? Infinity, siblingsOf(parent).length);
        noteArrival(id, parent, fromParent);
        noteDeparture(id, fromParent, parent);
        noteChange(fromParent);
        record('kit:move', { id, fromParent, fromIndex, toParent: parent, toIndex }, 'move');
      });
    },

    reorder(id, index) {
      const node = requireNode(id);
      refuse(id, 'reorder');
      const parent = node.parent;
      if (staysPut(siblingsOf(parent), id, index)) return;
      edit('reorder', parent !== null, () => {
        noteChange(parent);
        const fromIndex = siblingsOf(parent).indexOf(id);
        record('kit:move', { id, fromParent: parent, fromIndex, toParent: parent, toIndex: slotIndex(index ?? Infinity, siblingsOf(parent).length) }, 'reorder');
      });
    },
  };
}
