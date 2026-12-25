import { outermost } from '@weasel-js/select';
import type { NodeId } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import { withoutPageStructure } from 'core/scene/nodeGates';
import { scenePoseFrame, type PoseFrame } from './poseFrame';
import { composesFrames } from 'core/scene/composeFrame';
import { translatePoseViaDescriptor, type PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { AnyScene } from 'core/scene/anyScene';

/** The ids in `ids` that are in the scene and that no other id in `ids` holds, pages and the page run left out
 *  first, since no action copies or moves them: a page selected with its content does not swallow that content. */
export function rootsAmong(scene: AnyScene, ids: readonly string[]): NodeId[] {
  const parentOf = (id: string) => scene.get(asNodeId(id))?.parent ?? null;
  return outermost(withoutPageStructure(scene, ids.map((id) => asNodeId(id))), parentOf)
    .filter((id) => scene.get(id) !== undefined);
}

/** {@link rootsAmong} back to front: what a copy inserts, in this order, so the copies stack as
 *  the originals do whatever order the selection was made in. */
export function copiedRoots(scene: AnyScene, ids: readonly string[]): NodeId[] {
  const roots = rootsAmong(scene, ids);
  if (roots.length < 2) return roots;
  const order = new Map<string, number>();
  let i = 0;
  for (const id of scene.renderOrder()) order.set(id, i++);
  return roots.sort((a, b) => (order.get(a) ?? i) - (order.get(b) ?? i));
}

/** Whether `id` draws a path derived from other nodes. Its pose is a
 *  placeholder: the path follows the nodes it derives from. */
function derivesPathOnly(scene: AnyScene, id: string): boolean {
  const node = scene.get(asNodeId(id));
  return node?.derivePath !== undefined && node.derivePose === undefined
    && Array.isArray(node.dependsOn) && node.dependsOn.length > 0;
}

/**
 * The nodes a translation of `ids` has to act on. A node whose pose is derived
 * from an id list cannot be moved itself, since a pose written to it is
 * overwritten on the next read, so the nodes it derives from stand in for it,
 * through however many derived nodes that takes. A node reached that way which
 * derives only its path — a wire under a label — follows its own dependencies
 * and is not written. Each id appears once, in the order it was first reached.
 */
export function moveSources(scene: AnyScene, ids: readonly string[]): string[] {
  const out = new Set<string>();
  const walked = new Set<string>();
  const visit = (id: string, reached: boolean): void => {
    if (walked.has(id) || (reached && derivesPathOnly(scene, id))) return;
    walked.add(id);
    const node = scene.get(asNodeId(id));
    const deps = node?.derivePose !== undefined && Array.isArray(node.dependsOn) ? node.dependsOn : [];
    if (deps.length === 0) out.add(id);
    else for (const dep of deps) visit(dep, true);
  };
  for (const id of ids) visit(id, false);
  return [...out];
}

/**
 * The nodes outside `ids`' subtrees that a copy of them copies too: everything a copied pose deriving from an id list
 * is drawn from, through any depth, so the copy follows copies and lands where it is put. A node reached that way
 * which derives only its path is left out, as {@link moveSources} leaves it, and is followed where it is.
 */
export function derivedSources(scene: AnyScene, ids: readonly string[]): NodeId[] {
  const copied = new Set<string>();
  for (const root of rootsAmong(scene, ids)) for (const id of subtreeIds(scene, root)) copied.add(id);
  const out = new Set<string>();
  const walked = new Set<string>();
  const visit = (id: string, reached: boolean): void => {
    if (walked.has(id) || (reached && derivesPathOnly(scene, id))) return;
    walked.add(id);
    const node = scene.get(asNodeId(id));
    if (node === undefined) return;
    if (reached && !copied.has(id)) out.add(id);
    if (node.derivePose !== undefined && Array.isArray(node.dependsOn)) for (const dep of node.dependsOn) visit(dep, true);
  };
  for (const id of copied) visit(id, false);
  return [...out].map((id) => asNodeId(id));
}

/**
 * The nodes that shape `ids`, whether or not one is stored in another's
 * frame: for an edit that holds a written frame's contents where they draw,
 * as a resize does, and so writes each of them itself. A
 * node whose pose is derived cannot be written itself, so what it derives
 * from stands in for it — a container's children, or the ids a node names —
 * through however many derived nodes that takes, leaving out one reached that
 * way which derives only its path, as {@link moveSources} does. A node with
 * nothing standing in for it — no `derivePose`, or a container with no
 * children, which draws at its own pose — is its own source. Each id appears
 * once, in the order it was first reached.
 */
export function allShapeSources(scene: AnyScene, ids: readonly string[]): string[] {
  const out = new Set<string>();
  const walked = new Set<string>();
  const visit = (id: string, reached: boolean): void => {
    if (walked.has(id) || (reached && derivesPathOnly(scene, id))) return;
    walked.add(id);
    const node = scene.get(asNodeId(id));
    const deps = node?.derivePose === undefined
      ? []
      : node.dependsOn === 'children' ? scene.childrenOf(asNodeId(id)) : node.dependsOn ?? [];
    if (deps.length === 0) out.add(id);
    else for (const dep of deps) visit(dep, true);
  };
  for (const id of ids) visit(id, false);
  return [...out];
}

/** The nodes a rotation, flip, or alignment of `ids` has to write:
 *  {@link allShapeSources} less each one the frame of another carries. */
export function shapeSources(scene: AnyScene, ids: readonly string[]): string[] {
  return uncarried(scenePoseFrame(scene), allShapeSources(scene, ids));
}

/** `ids` less each one stored, through any depth of frames, in the frame of
 *  another of them: writing that one already carries it, and writing it too
 *  would move it twice. */
export function uncarried<T extends string>(frame: PoseFrame<unknown>, ids: readonly T[]): T[] {
  if (ids.length < 2 || !composesFrames(frame.pc)) return [...ids];
  const set = new Set<string>(ids);
  return ids.filter((id) => {
    const seen = new Set<string>();
    for (let at = frame.frame(asNodeId(id)); at !== null && !seen.has(at); at = frame.frame(at)) {
      if (set.has(at)) return false;
      seen.add(at);
    }
    return true;
  });
}

/** Every node writing `id` moves besides itself: what it holds, and what it is drawn from where its pose derives
 *  from an id list, through any depth of either. */
export function reachedBy(scene: AnyScene, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  const step = (next: string): void => {
    if (next === id || seen.has(next)) return;
    seen.add(next);
    stack.push(next);
  };
  while (stack.length > 0) {
    const at = stack.pop()!;
    for (const child of scene.childrenOf(asNodeId(at))) step(child);
    const node = scene.get(asNodeId(at));
    if (node?.derivePose !== undefined && Array.isArray(node.dependsOn)) {
      for (const dep of node.dependsOn) if (!derivesPathOnly(scene, dep)) step(dep);
    }
  }
  return seen;
}

/**
 * The items an arrangement of `ids` acts on, whatever their order: `ids` less each one another of them holds,
 * carries in its frame, or is drawn from, since writing that other already moves it. A derived node or a group
 * selected with what it moves then acts as one unit about its own box. Of two that reach each other, the first stays.
 */
export function independentItems<T extends string>(scene: AnyScene, frame: PoseFrame<unknown>, ids: readonly T[]): T[] {
  const base = uncarried(frame, ids);
  if (base.length < 2) return base;
  const reach = base.map((id) => reachedBy(scene, id));
  return base.filter((x, i) => !base.some((y, j) => j !== i && reach[j]!.has(x) && (j < i || !reach[i]!.has(y))));
}

/** `id` and everything under it, a parent ahead of its children. */
export function subtreeIds(scene: AnyScene, id: NodeId): NodeId[] {
  const out: NodeId[] = [];
  const walk = (at: NodeId): void => {
    out.push(at);
    for (const child of scene.childrenOf(at)) walk(child);
  };
  walk(id);
  return out;
}

/**
 * The nodes whose stored pose has to change for `ids` to move as a unit: each
 * selected node and its descendants, less any stored in the frame of another
 * node in the set, which that frame carries.
 */
export function translateTargets(
  scene: AnyScene,
  frame: PoseFrame<unknown>,
  ids: readonly string[],
): NodeId[] {
  const moving = new Set<NodeId>();
  for (const root of rootsAmong(scene, ids)) {
    for (const id of subtreeIds(scene, root)) moving.add(id);
  }
  return [...moving].filter((id) => {
    const storedIn = frame.frame(id);
    return storedIn === null || !moving.has(storedIn);
  });
}

/** The world translation `(dx, dy)` as a translation of `id`'s stored pose,
 *  which under a turned frame points another way. `null` in a singular frame,
 *  where no stored translation follows it and the node is left where it is. */
export function storedDelta(
  frame: PoseFrame<unknown>,
  descriptor: PoseDescriptor<unknown>,
  id: NodeId,
  dx: number,
  dy: number,
): { dx: number; dy: number } | null {
  if (frame.frame(id) === null) return { dx, dy };
  const world = frame.world(id);
  const fromPose = frame.local(id, world);
  const toPose = frame.local(id, translatePoseViaDescriptor(world, dx, dy, descriptor));
  if (fromPose === null || toPose === null) return null;
  const from = descriptor.getBounds(fromPose);
  const to = descriptor.getBounds(toPose);
  return { dx: to.x - from.x, dy: to.y - from.y };
}
