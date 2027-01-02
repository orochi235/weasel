import { getOwn } from '@weasel-js/registry';
import { reachableIds } from '../scene/nodeState/nodeGates';
import type { EditingSession } from '../scene/sessions/editingSession';
import { guardLifted } from '../scene/sessions/lockGuard';
import type { SceneMutators } from '../scene/store/sceneMutators';
import { legalSelection } from '../scene/sessions/sceneSelection';
import { relayerMisfit, relayeredSubtree } from '../scene/hierarchy/treeRules';
import type { Scene } from '../scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { ArrangeArgs } from './arrange';
import { lockWatch, stagedContent, stagedPlacing, stagedTree } from './stagedEdits';
import { stagedLayouts } from './stagedLayouts';
import type { Op } from '@weasel-js/history';

/** A node's pose, data, and parent, as a batch of ops leaves them. `pose` is stored in `parent`'s frame. */
export interface WrittenNode {
  pose: unknown;
  data: unknown;
  parent: string | null;
  /** Whether the ops write its pose, even the one it has; false where they write only its data. */
  posed: boolean;
}

/**
 * The pose, data, and parent `ops` leave each node whose pose or data they write, by id, read by applying
 * them to a recorder rather than the scene; null when one cannot be read that
 * way. A node only re-parented, re-layered, inserted, or removed is not in it.
 * A registered op is read through a copy rebuilt from its args by the scene's
 * own `opRegistry`, since several record their undo on first apply and that
 * apply belongs to the real one. An op with no name cannot be copied, so the
 * answer is null when the batch holds one, unless it is `sessionOnly`, which
 * no other op's effect depends on and is left out.
 *
 * The recorder holds writes to the rules the scene does: a relayer takes the
 * subtree, a reparent or relayer the scene would refuse and a write naming a
 * node that is not there make the answer null, as the scene would refuse the
 * batch, and the selection keeps what the scene's would. The scene's declared
 * layouts settle over the staged tree once the last op is read, and each node
 * they move is in the answer; an arrival handler reads the live scene, so
 * where one is installed and would run the answer is null. The answer is
 * quantized as the scene's quantize rule commits it. Locks are not applied:
 * a write to a locked node is answered as though it landed, so a caller can
 * see that the batch writes one.
 */
export function writtenBy(sc: Scene<unknown, string, unknown>, ops: readonly Op[]): Map<string, WrittenNode> | null {
  return recordBatch(sc, ops)?.written() ?? null;
}

function recordBatch(sc: Scene<unknown, string, unknown>, ops: readonly Op[]): Recorder | null {
  const recorder = createRecorder(sc);
  for (const op of ops) {
    if (op.sessionOnly) continue;
    if (!recordedOn(recorder, sc, op)) return null;
  }
  return recorder.settle() ? recorder : null;
}

/** The document's node and child lookups after a batch, with its written poses and data quantized. */
export function stagedWrites(sc: Scene<unknown, string, unknown>, ops: readonly Op[]) {
  const recorder = recordBatch(sc, ops);
  if (!recorder) return null;
  const written = recorder.written();
  for (const [id, { pose, data }] of written) {
    const node = recorder.getNode(id)!;
    if (node.pose !== pose || node.data !== data) recorder.update(id, { pose, data });
  }
  return {
    written,
    source: {
      get: recorder.getNode,
      childrenOf: (id: NodeId) => (recorder.orders.get(id) as readonly NodeId[] | undefined) ?? sc.childrenOf(id),
      overrides: sc.overrides,
      scroll: sc.scroll,
      composition: sc.composition,
    },
  };
}

/**
 * Whether applying `ops` would run into a lock: the scene refuses to write, move, relayer, reorder, or remove a locked
 * node, or to put one in a locked container or on a locked layer. Each op is judged with the ones before it applied, so
 * a batch that unlocks a node may then write it. Ops are read as {@link writtenBy} reads them, up to the first that
 * cannot be, so true is always a refusal and a batch with an op of its own kind may still meet a lock. A session that
 * is read-only refuses every edit, and inside `scene.unlocked` no lock refuses one.
 */
export function writesLocked(sc: Scene<unknown, string, unknown>, ops: readonly Op[]): boolean {
  const edits = ops.filter((op) => !op.sessionOnly);
  // A host's partial scene has no locks to meet.
  if (edits.length === 0 || typeof sc.isLocked !== 'function') return false;
  if ((sc as Partial<Pick<EditingSession<unknown, string, unknown>, 'readOnly'>>).readOnly === true) return true;
  if (guardLifted(sc)) return false;
  const recorder = createRecorder(sc);
  for (const op of edits) {
    const read = recordedOn(recorder, sc, op);
    if (recorder.metLock()) return true;
    if (!read) return false;
  }
  recorder.settle();
  return recorder.metLock();
}

/** Apply a copy of `op` to `recorder`. False when it cannot be read that way, or the scene would refuse it. */
function recordedOn(recorder: Recorder, sc: Scene<unknown, string, unknown>, op: Op): boolean {
  if (!op.name || (op.name === 'arrange' && !(op.args as ArrangeArgs | undefined)?.placed)) return false;
  try {
    const copy = sc.opRegistry.rebuild(op.name, op.args);
    if (!copy) return false;
    copy.apply(recorder.adapter);
    return true;
  } catch {
    return false;
  }
}

type Recorder = ReturnType<typeof createRecorder>;

function createRecorder(sc: Scene<unknown, string, unknown>) {
  const tree = stagedTree(sc);
  const { orders, getNode, getChildren, requireNode, update, parentOf } = tree;
  const layouts = stagedLayouts(sc, getNode, getChildren);
  const layerAt = new Map(sc.layers.map((layer, i) => [layer.id as string, i]));
  const reads = { node: getNode, layerIndex: (layer: string) => layerAt.get(layer), children: getChildren };
  const gates = { layers: sc.layers, get: (id: NodeId) => getNode(id) };
  const legal = (ids: readonly string[]) => [...legalSelection(ids, (kept) => reachableIds(gates, kept), parentOf)];
  let selection = legal(sc.getSelection());
  const narrow = () => { selection = legal(selection); };
  const lock = lockWatch(gates);
  const { guard, guardLayer } = lock;
  const content = stagedContent(sc, tree, layouts, gates, guard);
  const placing = stagedPlacing(sc, tree, layouts, reads, lock);
  const resolveLayout: SceneMutators<unknown, string, unknown>['resolveLayout'] =
    (key) => sc.registry.layout ? getOwn(sc.registry.layout, key) : undefined;
  const removeNodes = (ids: readonly string[], keep?: readonly string[], undoInsert?: boolean) => {
    placing.remove(ids, keep, undoInsert).forEach(content.forget);
    narrow();
  };
  const adapter: SceneMutators<unknown, string, unknown> & {
    getSelection(): string[];
    setSelection(ids: string[]): void;
  } = {
    getNode,
    getParent: parentOf,
    getChildren,
    getRemovalClosure: placing.closureOf,
    getFnKeys: () => [],
    getSelection: () => selection.slice(),
    resolveLayout,
    setPose: content.setPose,
    setLayoutPose: (id, pose) => content.setPose(id, pose),
    withLayoutRestore: content.withLayoutRestore,
    noteArranged: layouts.arranged,
    setData: content.setData,
    setParent(id, parent) {
      placing.setParent(id, parent);
      narrow();
    },
    placeChild: placing.placeChild,
    setChildOrder: placing.setChildOrder,
    setLayer(id, layer) {
      const node = requireNode(id);
      guard(id);
      const misfit = relayerMisfit(reads, id, layer);
      if (misfit) throw new Error(`writtenBy: cannot put "${id}" on layer "${layer}" (${misfit})`);
      // As the scene's: a node already on `layer` moves nothing, its subtree included.
      if (node.layer === layer) return;
      guardLayer(layer);
      const subtree = relayeredSubtree(reads, id);
      subtree.forEach(guard);
      for (const sid of subtree) update(sid, { layer });
      narrow();
    },
    setDependsOn: content.setDependsOn,
    setLayout(id, layout) {
      guard(id);
      const resolved = typeof layout === 'string' ? resolveLayout(layout) : layout;
      if (resolved === undefined) throw new Error('Unknown layout');
      content.setLayout(id, resolved);
    },
    setHidden: (id, hidden) => { update(id, { hidden }); narrow(); },
    setLocked: (id, locked) => { update(id, { locked }); narrow(); },
    setSelection: (ids) => { selection = legal(ids); },
    removeNode: (id) => removeNodes([id]),
    removeNodes,
    insertNodes: placing.insertNodes,
    insertNode: placing.insert,
  };
  return { adapter, written: content.written, metLock: lock.met, settle: content.settle, getNode, update, orders };
}
