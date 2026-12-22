import { sameValue as same } from './sameValue';
import type { AddNodeSpec, Node, NodeId, Scene } from './types';

/**
 * Bring `scene` from `prev` to `next`: add what `next` gained, remove what it
 * lost, and write only the fields that changed between the two.
 *
 * The diff is spec against spec, not spec against scene, so whatever the scene
 * did since `prev` — a node dragged, an edge authored by a gesture — survives
 * unless `next` changes that same field. The writes are untracked: syncing to
 * outside data is not an undo step.
 *
 * Every spec needs an `id`, and `next` must be in an order `createScene` would
 * accept — parents and dependencies before what names them. Siblings stand in
 * `next`'s order wherever a parent's children in it differ from `prev`'s, by an
 * addition or a reorder; elsewhere a reorder made in the scene stays. A node whose
 * `kind` or derive functions change is removed and added again, along with
 * everything its removal takes with it, and stays selected and scrolled if it was.
 */
export function reconcileSpecs<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  prev: readonly AddNodeSpec<TData, TLayer, TPose>[],
  next: readonly AddNodeSpec<TData, TLayer, TPose>[],
): void {
  const prevById = byId(prev);
  const nextById = byId(next);
  const gone: NodeId[] = [];
  for (const [id, before] of prevById) {
    const after = nextById.get(id);
    if (after === undefined || needsReplace(before, after)) gone.push(id);
  }
  const removing = scene.removalClosure(gone.filter((id) => scene.get(id) !== undefined));
  const removed = new Set(removing);
  // A node removal takes only because it goes with a replaced one comes back as the scene had it.
  const replaced = new Set(gone);
  const taken = new Map(removing.filter((id) => !replaced.has(id)).map((id) => [id, scene.get(id)!] as const));

  // A replaced node is the same node to whoever selected it or scrolled it.
  const selected = scene.getSelection();
  const scrolled = removing.flatMap((id) => {
    const offset = scene.scroll.get(id);
    return offset === undefined ? [] : [[id, offset] as const];
  });
  const changedLayers = new Map<NodeId, TLayer>();
  const startLayer = new Map<NodeId, TLayer>();
  for (const spec of next) {
    const id = spec.id!;
    const before = prevById.get(id);
    if (!before || spec.layer === before.layer || !scene.get(id) || removed.has(id)) continue;
    changedLayers.set(id, spec.layer);
    rememberSubtreeLayers(scene, id, startLayer);
  }

  // Syncing to outside data reaches a node a lock guards, as a replay does.
  scene.untracked(() => scene.unlocked(() => {
    scene.removeMany(removing);
    for (const spec of next) {
      const id = spec.id!;
      const before = prevById.get(id);
      if (scene.get(id) === undefined || before === undefined || removed.has(id)) {
        scene.add(spec);
        const live = taken.get(id);
        if (live !== undefined && before !== undefined) restoreLive(scene, id, spec, before, live);
        continue;
      }
      const parent = spec.parent ?? null;
      const moves = parent !== (before.parent ?? null);
      const relayers = spec.layer !== before.layer;
      // A child may not sit below its parent's layer, so the layer goes first unless the old parent forbids it.
      const layerFirst = relayers && moves && allowedUnder(scene, scene.get(id)!.parent, spec.layer);
      if (layerFirst) scene.setLayer(id, spec.layer);
      if (moves) scene.move(id, parent);
      if (relayers && !layerFirst) scene.setLayer(id, spec.layer);
      // A retarget moves the data's `foundHidden` along, so it goes first: data `next` states is already in its order.
      if (!same(spec.dependsOn, before.dependsOn)) scene.setDependsOn(id, spec.dependsOn);
      if (!same(spec.data, before.data)) scene.update(id, { data: spec.data });
      if (!same(spec.units, before.units)) scene.setUnits(id, spec.units ?? null);
      if (spec.clip !== before.clip) scene.setClip(id, spec.clip ?? null);
      if (!same(spec.page, before.page)) scene.setPage(id, spec.page ?? null);
      if (!same(spec.pageRun, before.pageRun)) scene.setPageRun(id, spec.pageRun ?? null);
      if (!same(spec.lod, before.lod)) scene.setLod(id, spec.lod ?? null);
      if (!same(spec.pose, before.pose)) scene.setPose(id, spec.pose);
      if ((spec.hidden === true) !== (before.hidden === true)) scene.setHidden(id, spec.hidden === true);
      if ((spec.locked === true) !== (before.locked === true)) scene.setLocked(id, spec.locked === true);
    }
    if (startLayer.size) {
      for (const node of scene.renderOrderNodes()) {
        if (removed.has(node.id)) continue;
        restoreLayer(scene, node.id, changedLayers.get(node.id) ?? startLayer.get(node.id));
      }
    }
    reorderToSpecs(scene, prev, next);
    for (const [id, offset] of scrolled) if (scene.get(id) !== undefined) scene.scroll.set(id, offset);
    if (selected.some((id) => removed.has(id))) {
      scene.setSelection(selected.filter((id) => scene.get(id) !== undefined));
    }
  }));
}

/** Give `id`, just added again from `spec`, each field `live` held where `spec` and `before` agree on it: what the
 *  scene did to the node since `before` survives its re-add as it survives an update. */
function restoreLive<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: NodeId,
  spec: AddNodeSpec<TData, TLayer, TPose>,
  before: AddNodeSpec<TData, TLayer, TPose>,
  live: Node<TData, TLayer, TPose>,
): void {
  const kept = <T>(stated: T, was: T, now: T): boolean => same(stated, was) && !same(now, stated);
  if (kept(spec.parent ?? null, before.parent ?? null, live.parent) && (live.parent === null || scene.get(live.parent) !== undefined)) {
    scene.move(id, live.parent);
  }
  if (spec.layer === before.layer) restoreLayer(scene, id, live.layer);
  if (kept(spec.dependsOn, before.dependsOn, live.dependsOn)) scene.setDependsOn(id, live.dependsOn);
  if (kept(spec.data, before.data, live.data)) scene.update(id, { data: live.data });
  if (kept(spec.units, before.units, live.units)) scene.setUnits(id, live.units ?? null);
  if (spec.clip === before.clip && live.clip !== spec.clip) scene.setClip(id, live.clip ?? null);
  if (kept(spec.page, before.page, live.page)) scene.setPage(id, live.page ?? null);
  if (kept(spec.pageRun, before.pageRun, live.pageRun)) scene.setPageRun(id, live.pageRun ?? null);
  if (kept(spec.lod, before.lod, live.lod)) scene.setLod(id, live.lod ?? null);
  if (kept(spec.pose, before.pose, live.pose)) scene.setPose(id, live.pose);
  if ((spec.hidden === true) === (before.hidden === true) && (live.hidden === true) !== (spec.hidden === true)) {
    scene.setHidden(id, live.hidden === true);
  }
  if ((spec.locked === true) === (before.locked === true) && (live.locked === true) !== (spec.locked === true)) {
    scene.setLocked(id, live.locked === true);
  }
}

function rememberSubtreeLayers<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  root: NodeId,
  layers: Map<NodeId, TLayer>,
): void {
  const pending = [root];
  while (pending.length) {
    const id = pending.pop()!;
    if (layers.has(id)) continue;
    layers.set(id, scene.get(id)!.layer);
    for (const child of scene.childrenOf(id)) pending.push(child);
  }
}

/** Put `id` back on `layer` where its parent's layer, which may have just moved, still lets it stand there. */
function restoreLayer<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  id: NodeId,
  layer: TLayer | undefined,
): void {
  const node = scene.get(id)!;
  if (layer === undefined || node.layer === layer) return;
  if (allowedUnder(scene, node.parent, layer)) scene.setLayer(id, layer);
}

/** Whether a child of `parent` may stand on `layer`: not below the parent's own. */
function allowedUnder<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  parent: NodeId | null,
  layer: TLayer,
): boolean {
  const p = parent === null ? undefined : scene.get(parent);
  if (p === undefined) return true;
  const rank = (l: TLayer) => scene.layers.findIndex((r) => r.id === l);
  return rank(layer) >= rank(p.layer);
}

/** Each parent whose spec children `next` lists differently from `prev` gets
 *  them in `next`'s order, in the slots they hold among its children now, so
 *  a child no spec names keeps its place. */
function reorderToSpecs<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  prev: readonly AddNodeSpec<TData, TLayer, TPose>[],
  next: readonly AddNodeSpec<TData, TLayer, TPose>[],
): void {
  const before = childLists(prev);
  for (const [parent, wanted] of childLists(next)) {
    if (same(wanted, before.get(parent))) continue;
    const named = new Set(wanted);
    const siblings = parent === null ? scene.roots : scene.childrenOf(parent);
    const slots = siblings.flatMap((id, i) => (named.has(id) ? [i] : []));
    const order = wanted.filter((id) => siblings.includes(id));
    const final = [...siblings];
    slots.forEach((slot, k) => { final[slot] = order[k]!; });
    // Left to right, each move brings a later child forward and leaves every earlier place as it ends.
    final.forEach((id, i) => {
      const now = parent === null ? scene.roots : scene.childrenOf(parent);
      if (now[i] !== id) scene.reorder(id, i);
    });
  }
}

function childLists<T extends { id?: NodeId; parent?: NodeId | null }>(specs: readonly T[]): Map<NodeId | null, NodeId[]> {
  const out = new Map<NodeId | null, NodeId[]>();
  for (const spec of specs) {
    const parent = spec.parent ?? null;
    out.set(parent, [...(out.get(parent) ?? []), spec.id!]);
  }
  return out;
}

function byId<T extends { id?: NodeId }>(specs: readonly T[]): Map<NodeId, T> {
  const out = new Map<NodeId, T>();
  for (const spec of specs) {
    if (spec.id === undefined) throw new Error('reconcileSpecs: every spec needs an id');
    if (out.has(spec.id)) throw new Error(`reconcileSpecs: id "${spec.id}" appears more than once`);
    out.set(spec.id, spec);
  }
  return out;
}

function needsReplace<TData, TLayer extends string, TPose>(
  a: AddNodeSpec<TData, TLayer, TPose>,
  b: AddNodeSpec<TData, TLayer, TPose>,
): boolean {
  return a.kind !== b.kind
    || a.pickable !== b.pickable
    || a.consumesChildren !== b.consumesChildren
    || a.derivePath !== b.derivePath
    || a.derivePose !== b.derivePose
    || a.clipFromPose !== b.clipFromPose
    || a.copiesFromPose !== b.copiesFromPose
    || a.layout !== b.layout;
}
