import { sameValue as same } from './sameValue';
import { reconcileShape } from './specShape';
import type { AddNodeSpec, NodeId, Scene } from './types';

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
 * addition or a reorder; elsewhere a reorder made in the scene stays. Changes to
 * a node's kind or derive functions preserve its identity and connections.
 */
export function reconcileSpecs<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  prev: readonly AddNodeSpec<TData, TLayer, TPose>[],
  next: readonly AddNodeSpec<TData, TLayer, TPose>[],
): void {
  const prevById = byId(prev);
  const nextById = byId(next);
  const gone = [...prevById.keys()].filter((id) => !nextById.has(id) && scene.get(id) !== undefined);
  const changedLayers = new Map<NodeId, TLayer>();
  const startLayer = new Map<NodeId, TLayer>();
  for (const spec of next) {
    const id = spec.id!;
    const before = prevById.get(id);
    if (!before || spec.layer === before.layer || !scene.get(id)) continue;
    changedLayers.set(id, spec.layer);
    rememberSubtreeLayers(scene, id, startLayer);
  }

  // Syncing to outside data reaches a node a lock guards, as a replay does.
  scene.untracked(() => scene.unlocked(() => {
    for (const spec of next) {
      const id = spec.id!;
      const before = prevById.get(id);
      const node = scene.get(id);
      if (!node || !before) {
        scene.add(spec);
        continue;
      }
      reconcileShape(scene, node, before, spec);
      const parent = spec.parent ?? null;
      const moves = parent !== (before.parent ?? null);
      const relayers = spec.layer !== before.layer;
      // A child may not sit below its parent's layer, so the layer goes first unless the old parent forbids it.
      const layerFirst = relayers && moves && allowedUnder(scene, scene.get(id)!.parent, spec.layer);
      if (layerFirst) scene.setLayer(id, spec.layer);
      const clearsRun = parent !== null && node.pageRun !== undefined && spec.pageRun === undefined;
      if (clearsRun) scene.setPageRun(id, null);
      if (moves) scene.move(id, parent);
      if (relayers && !layerFirst) scene.setLayer(id, spec.layer);
      // A retarget moves the data's `foundHidden` along, so it goes first: data `next` states is already in its order.
      if (!same(spec.dependsOn, before.dependsOn)) scene.setDependsOn(id, spec.dependsOn);
      if (!same(spec.data, before.data)) scene.update(id, { data: spec.data });
      if (!same(spec.units, before.units)) scene.setUnits(id, spec.units ?? null);
      if (spec.clip !== before.clip) scene.setClip(id, spec.clip ?? null);
      if (!same(spec.page, before.page)) scene.setPage(id, spec.page ?? null);
      if (!clearsRun && !same(spec.pageRun, before.pageRun)) scene.setPageRun(id, spec.pageRun ?? null);
      if (!same(spec.lod, before.lod)) scene.setLod(id, spec.lod ?? null);
      if (!same(spec.pose, before.pose)) scene.setPose(id, spec.pose);
      if ((spec.hidden === true) !== (before.hidden === true)) scene.setHidden(id, spec.hidden === true);
      if ((spec.locked === true) !== (before.locked === true)) scene.setLocked(id, spec.locked === true);
    }
    if (startLayer.size) {
      for (const node of scene.renderOrderNodes()) {
        restoreLayer(scene, node.id, changedLayers.get(node.id) ?? startLayer.get(node.id));
      }
    }
    removeDropped(scene, gone, next);
    reorderToSpecs(scene, prev, next);
  }));
}

function removeDropped<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  gone: NodeId[],
  next: readonly AddNodeSpec<TData, TLayer, TPose>[],
): void {
  if (!gone.length) return;
  let closure = new Set(scene.removalClosure(gone));
  for (const spec of next) {
    const id = spec.id!;
    if (!closure.has(id)) continue;
    const node = scene.get(id)!;
    if (node.parent !== null && closure.has(node.parent)) {
      scene.move(id, spec.parent ?? null);
      closure = new Set(scene.removalClosure(gone));
    }
    if (Array.isArray(node.dependsOn) && node.dependsOn.some((dep) => closure.has(dep))) {
      scene.setDependsOn(id, spec.dependsOn);
    }
    closure = new Set(scene.removalClosure(gone));
  }
  scene.removeMany(gone);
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
  const nextIds = new Set(next.map((spec) => spec.id!));
  for (const [parent, wanted] of childLists(next)) {
    const surviving = before.get(parent)?.filter((id) => nextIds.has(id));
    if (same(wanted, surviving)) continue;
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
