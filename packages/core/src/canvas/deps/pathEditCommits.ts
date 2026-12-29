/**
 * What the `editAnchors` dep commits: an edit finished by every path-edit
 * extension, the other nodes the extensions change with it, and the same for
 * a whole-node transform's batch.
 */
import { nodeShapesOf } from 'canvas/nodeShapeRegistry';
import type { PointOrigin, PolygonPath } from '@weasel-js/geom';
import type { Op } from 'core/ops/types';
import { createSetPoseOp } from 'core/ops/setPose';
import { createSetDataOp } from 'core/ops/setData';
import { createDeleteOp } from 'core/ops/delete';
import { writtenBy } from 'core/ops/writtenBy';
import type { TransformFollower, TransformPreviewNode, TransformPreviewRemoval } from 'interactions/actions/transformFinish';
import type { NodeId } from 'core/scene/types';
import { sceneDependentsOf } from 'core/scene/dependents';
import { pathEditPathOf, storeEditablePath } from 'domains/paths/editablePath';
import { documentFramesOf, drawnNodeOf, shownIn, shownNodeOf } from 'domains/paths/nodeFrame';
import { withoutShapeGenerator } from 'domains/paths/shapeGenerator';
import {
  withoutGeometryBoundData, type PathEditExtension, type PathEditFinishCtx, type PathEditOther, type PathTransformFinishCtx,
} from 'domains/paths/pathEditExtension';
import type { AnyScene } from 'core/scene/anyScene';

export type EditableNode = { pose: unknown; data: unknown };
type PendingNode = Partial<EditableNode> & { parent?: string | null };

/** What {@link finishEdit} answers: the edited path, the data set beside it, and the other nodes it changes, by id. */
export interface Finished {
  path: PolygonPath;
  data: Record<string, unknown> | null;
  others: Map<string, PathEditOther>;
}

/** The scene as an extension's `finishEdit` reads it. */
export function finishCtx(sc: AnyScene, id: string, extensions: readonly PathEditExtension[]): PathEditFinishCtx {
  return {
    id,
    node(nid) {
      const node = shownNodeOf(sc, nid, 'document');
      return node ?? null;
    },
    path: (nid) => pathEditPathOf(shownNodeOf(sc, nid, 'document') as EditableNode | undefined, extensions, nodeShapesOf(sc)),
    dependents: (nid) => sceneDependentsOf(sc, nid as NodeId),
    locked: (nid) => sc.isLocked(nid as NodeId),
  };
}

/** `o` laid over what `others` already holds for its node: updates merged, and a removal from either winning. */
export function addOther(others: Map<string, PathEditOther>, o: PathEditOther): void {
  const had = others.get(o.id);
  if (o.remove || had?.remove) {
    others.set(o.id, { id: o.id, remove: true });
    return;
  }
  const path = o.path ?? had?.path;
  const data = o.data || had?.data ? { ...had?.data, ...o.data } : undefined;
  others.set(o.id, { id: o.id, ...(path ? { path } : {}), ...(data ? { data } : {}) });
}

/** `worldPath` finished by each of `extensions` in turn, the data they set
 *  beside it, and the other nodes they change; null when one cannot finish it. */
export function finishEdit(
  extensions: readonly PathEditExtension[],
  node: EditableNode,
  worldPath: PolygonPath,
  origins: readonly (PointOrigin | null)[] | undefined,
  ctx: PathEditFinishCtx,
): Finished | null {
  let path = worldPath;
  let data: Record<string, unknown> | null = null;
  const others = new Map<string, PathEditOther>();
  for (const ext of extensions) {
    if (!ext.finishEdit) continue;
    const done = ext.finishEdit(node, path, origins, ctx);
    if (!done) return null;
    path = done.path;
    if (done.data) data = { ...(data ?? {}), ...done.data };
    for (const o of done.others ?? []) addOther(others, o);
  }
  return { path, data, others };
}

/** The ops that commit `others`, each from its node as committed. */
export function otherOps(
  sc: AnyScene,
  others: ReadonlyMap<string, PathEditOther>,
  label: string,
  extensions: readonly PathEditExtension[],
): { ops: Op[]; removed: readonly NodeId[] } | null {
  const roots = [...others.values()].flatMap((o) => o.remove ? [o.id as NodeId] : []);
  const removed = sc.removalClosure(roots);
  const gone = new Set(removed);
  const ops: Op[] = [];
  for (const o of others.values()) {
    const node = sc.get(o.id as NodeId);
    if (!node) continue;
    if (o.remove) {
      ops.push(createDeleteOp({ node, label }));
    } else if (!gone.has(node.id)) {
      if (o.path) {
        const reshape = reshapeOps(sc, o.id, o.path, label, o.data ?? null, extensions);
        if (reshape.length === 0) return null;
        ops.push(...reshape);
      } else if (o.data) {
        ops.push(createSetDataOp({ id: o.id, from: node.data, to: { ...(node.data as object), ...o.data }, label }));
      }
    }
  }
  return { ops, removed };
}

/** The ops that store `worldPath` where node `id` keeps its polygon, in its
 *  own frame, with `patch` laid over its data. `origins`, where the edit
 *  tracked them, go to `storeEditablePath`. */
export function reshapeOps(
  sc: AnyScene,
  id: string,
  worldPath: PolygonPath,
  label: string,
  patch: Record<string, unknown> | null,
  extensions: readonly PathEditExtension[],
  origins?: readonly (PointOrigin | null)[],
): Op[] {
  const node = sc.get(id as NodeId);
  if (!node) return [];
  // The document's frame: the path is in the document's world (`finishCtx`), and the op writes the document.
  const frame = documentFramesOf(sc)(node);
  if (frame?.inverts === false) return [];
  const next = storeEditablePath(shownIn(frame, drawnNodeOf(sc, node, 'document')), worldPath, extensions, origins, nodeShapesOf(sc));
  if (!next) return [];
  const reshape = createSetPoseOp({ id, from: node.pose, to: frame ? frame.local(next.pose) : next.pose, label });
  // A path edited by hand is no longer what its generator or warp makes: it becomes plain geometry.
  // Its skin and constraints stay, renumbered by the caller's patch where it has one, and the
  // form it was drawn from as storing it left it.
  const data = withoutGeometryBoundData(
    next.data === node.data ? node.data : withoutShapeGenerator(next.data), ['skin', 'constraints', 'representation'],
  );
  if (data === node.data && !patch) return [reshape];
  return [reshape, createSetDataOp({ id, from: node.data, to: { ...(data as object), ...patch }, label })];
}

/** The other nodes `extensions` change along with a transform that leaves the nodes in `after` as given; null when one refuses it. */
function transformOthers(
  sc: AnyScene,
  extensions: readonly PathEditExtension[],
  after: ReadonlyMap<string, PendingNode>,
): Map<string, PathEditOther> | null {
  const others = new Map<string, PathEditOther>();
  const finishing = extensions.filter((e) => e.finishTransform);
  if (finishing.length === 0 || after.size === 0) return others;
  const touched = new Set(after.keys());
  const addDescendants = (id: string): void => {
    for (const child of sc.childrenOf(id as NodeId)) {
      touched.add(child);
      addDescendants(child);
    }
  };
  for (const id of after.keys()) addDescendants(id);
  // Each node where the batch leaves it, read as the document holds the rest: a node it reparents, and what is under
  // that, composes through the new parent's chain.
  const frames = documentFramesOf(sc, {
    poses: new Map([...after].flatMap(([id, node]) => ('pose' in node ? [[id, node.pose] as const] : []))),
    parents: new Map([...after].flatMap(([id, node]) => (node.parent === undefined ? [] : [[id, node.parent] as const]))),
  });
  const nodeAfter = (id: string) => {
    const node = sc.get(id as NodeId);
    if (!node) return null;
    const original = drawnNodeOf(sc, node, 'document');
    const shape = { ...original, ...after.get(id) };
    return shownIn(frames(shape), shape);
  };
  const ctx: PathTransformFinishCtx = {
    ids: [...touched],
    node: nodeAfter,
    path: (id) => pathEditPathOf(nodeAfter(id) ?? undefined, extensions, nodeShapesOf(sc)),
    before: (id) => pathEditPathOf(shownNodeOf(sc, id, 'document') as EditableNode | undefined, extensions, nodeShapesOf(sc)),
    dependents: (id) => sceneDependentsOf(sc, id as NodeId),
    locked: (id) => sc.isLocked(id as NodeId),
  };
  for (const ext of finishing) {
    const done = ext.finishTransform!(ctx);
    if (!done) return null;
    for (const o of done) if (!touched.has(o.id)) addOther(others, o);
  }
  return others;
}

/** `ops`, a whole-node transform's batch, with the ops `extensions` add for the other nodes it changes; null when one refuses it. */
export function transformOps(
  sc: AnyScene,
  extensions: readonly PathEditExtension[],
  ops: readonly Op[],
  label: string,
): Op[] | null {
  const written = extensions.some((e) => e.finishTransform) ? writtenBy(sc, ops) : null;
  if (!written || written.size === 0) return [...ops];
  const after = new Map<string, PendingNode>();
  for (const [id, { posed, pose, data, parent }] of written) {
    after.set(id, { ...(posed ? { pose } : {}), data, parent });
  }
  const others = transformOthers(sc, extensions, after);
  const batch = others && otherOps(sc, others, label, extensions);
  return batch && [...ops, ...batch.ops];
}

/**
 * The other nodes `extensions` change along with a transform frame that
 * poses the nodes in `poses` as given, each as it would be stored: what
 * {@link transformOps} would commit for that frame, read off the same
 * {@link otherOps}. `data` holds what earlier followers previewed, by id.
 * Empty when nothing changes with it, or an extension refuses it; a node an
 * extension removes is in it as a removal.
 */
export function createTransformPreview(
  sc: AnyScene,
  extensions: readonly PathEditExtension[],
  poses: ReadonlyMap<string, unknown>,
  data: ReadonlyMap<string, unknown> = new Map(),
): (TransformPreviewNode | TransformPreviewRemoval)[] {
  if (!extensions.some((e) => e.finishTransform)) return [];
  const after = new Map<string, PendingNode>();
  for (const [id, pose] of poses) if (sc.get(id as NodeId)) after.set(id, { pose });
  for (const [id, next] of data) if (sc.get(id as NodeId)) after.set(id, { ...after.get(id), data: next });
  const others = transformOthers(sc, extensions, after);
  if (!others || others.size === 0) return [];
  const batch = otherOps(sc, others, 'preview', extensions);
  if (!batch) return [];
  const written = writtenBy(sc, batch.ops);
  const removals = batch.removed.map((id): TransformPreviewRemoval => ({ id, remove: true }));
  return [...[...(written ?? [])].flatMap(([id, w]): TransformPreviewNode[] => {
    const node = sc.get(id as NodeId);
    if (!node) return [];
    return [{ id, ...(w.posed ? { pose: w.pose } : {}), ...(w.data === node.data ? {} : { data: w.data }) }];
  }), ...removals];
}

/** The transform follower `extensions` make: each one's `finishTransform`, as
 *  {@link transformOps} and {@link createTransformPreview} read it. Null when none
 *  has one, so a transform runs no follower for them. */
export function pathEditFollower(sc: AnyScene, extensions: readonly PathEditExtension[]): TransformFollower | null {
  if (!extensions.some((e) => e.finishTransform)) return null;
  return {
    finish: (ops, label) => transformOps(sc, extensions, ops, label),
    preview: (poses, data) => createTransformPreview(sc, extensions, poses, data),
  };
}
