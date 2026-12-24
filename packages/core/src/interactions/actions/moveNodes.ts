import type { ActionDeps } from '@weasel-js/routing';
import type { Affine } from '@weasel-js/geom';
import {
  leadUnder, translatePoseViaDescriptor, type PoseDescriptor, type TranslateLead,
} from 'core/geometry/poseDescriptor';
import { createSetPoseOp } from 'core/ops/setPose';
import { sameValue } from 'core/scene/sameValue';
import { finiteThroughout } from './finiteFrame';
import type { Op } from 'core/ops/types';
import type { NodeId } from 'core/scene/types';
import { createGeometryDataOp, type GeometryProjection } from './geometryProjection';
import { nodeDescriptors, poseDescriptorOf } from './poseDescriptorDep';
import { scenePoseFrame, type PoseFrame } from './poseFrame';
import { moveSources, storedDelta, translateTargets } from './selectionSubtree';
import { commitTransformOps } from './transformFinish';
import type { AnyScene } from 'core/scene/anyScene';

/** `id`'s world pose now and moved by `(dx, dy)`: what leads the rest of a move, copy or repeat it is the first of. */
export function translateLead(
  frame: PoseFrame<unknown>, descriptor: PoseDescriptor<unknown>, id: NodeId, dx: number, dy: number,
): TranslateLead<unknown> {
  const from = frame.world(id);
  return { from, to: translatePoseViaDescriptor(from, dx, dy, descriptor) };
}

/** Which of `targets`, the `translateTargets` of `sources`, leads a move or copy of them: the first source where it is
 *  one, else the first target. */
export function leadingTarget(sources: readonly string[], targets: readonly NodeId[]): NodeId | undefined {
  return targets.find((id) => id === sources[0]) ?? targets[0];
}

/** The world pose change {@link moveNodesOps} makes the first node when it moves `ids` by `(dx, dy)`, for
 *  `RepeatableTransform` to keep; undefined when nothing leads. Read before the move is committed. */
export function moveLead(
  scene: AnyScene,
  ids: readonly string[],
  { dx, dy }: { dx: number; dy: number },
  deps?: Pick<ActionDeps, 'poseDescriptor'>,
): TranslateLead<unknown> | undefined {
  const frame = scenePoseFrame(scene);
  const sources = moveSources(scene, ids);
  const first = leadingTarget(sources, translateTargets(scene, frame, sources));
  if (first === undefined) return undefined;
  return translateLead(frame, nodeDescriptors(scene, poseDescriptorOf(deps?.poseDescriptor))(first), first, dx, dy);
}

/** The deps {@link moveNodes} reads; an action calling it declares these. */
export const MOVE_NODES_REQUIRES = [
  'scene', 'operands', 'applyOps', 'poseDescriptor', 'geometryProjection', 'transformFollowers',
] as const;

/**
 * One transform op per id, translating its authored pose by the stored-frame
 * delta `deltaOf` gives it, plus its data-held geometry's op when a
 * `geometryProjection` is wired. An id `deltaOf` answers null for is skipped,
 * as is one the translation leaves where it was, and one it answers with a
 * `lead` is translated with it.
 * Every translate commit — a drag, a nudge, {@link moveNodes} — builds its ops here.
 */
export function translateNodeOps(
  scene: AnyScene,
  ids: Iterable<NodeId>,
  deltaOf: (id: NodeId) => { dx: number; dy: number; lead?: TranslateLead<unknown> } | null,
  descriptorOf: (id: NodeId) => PoseDescriptor<unknown>,
  geometryProjection: GeometryProjection | undefined,
  label: string,
): Op[] {
  const ops: Op[] = [];
  for (const id of ids) {
    const node = scene.get(id);
    if (!node) continue;
    const l = deltaOf(id);
    if (!l) continue;
    // The authored pose, not the effective one: a derived node's effective
    // pose is its derivation, and writing that back would lose the
    // placeholder undo restores.
    const from = node.pose;
    const to = translatePoseViaDescriptor(from, l.dx, l.dy, descriptorOf(id), l.lead);
    // A step rounding absorbs, as one far out near the double range is, moves nothing.
    if (sameValue(from, to)) continue;
    ops.push(createSetPoseOp<unknown>({ id: id as string, from, to, label }));
    const m: Affine = [1, 0, 0, 1, l.dx, l.dy];
    const dataOp = createGeometryDataOp(geometryProjection, { id: id as string, data: node.data, pose: from }, m, to, label);
    if (dataOp) ops.push(dataOp);
  }
  return ops;
}

/**
 * The ops that move `ids` by `delta` the way a drag of them commits: each id
 * that is not itself derived (a derived one is moved through what it derives
 * from) and every descendant not carried by a moving frame, each translated in
 * the frame it is stored in. `delta` is in the coordinates a gesture's points
 * are — world on a 2D canvas — and the `poseDescriptor` dep turns it into each
 * pose's translation, so a 3D host's descriptor lands it on the node's plane.
 * `delta.lead`, a world pose change to move the first node by in its place,
 * repeats a move that landed a lead exactly (`RepeatableTransform`).
 */
export function moveNodesOps(
  scene: AnyScene,
  ids: readonly string[],
  delta: { dx: number; dy: number; lead?: TranslateLead<unknown> | undefined },
  deps?: Pick<ActionDeps, 'poseDescriptor' | 'geometryProjection'>,
  label = 'Move',
): Op[] {
  return moveEachOps(scene, [{ ids, ...delta }], deps, label);
}

/**
 * The ops that move each entry of `moves` by its own delta, each as
 * {@link moveNodesOps} moves it. A node two entries reach takes the delta of
 * the first that moves it, and every pose is read before any op is applied. None when
 * a pose would leave the double range.
 */
export function moveEachOps(
  scene: AnyScene,
  moves: readonly { ids: readonly string[]; dx: number; dy: number; lead?: TranslateLead<unknown> | undefined }[],
  deps?: Pick<ActionDeps, 'poseDescriptor' | 'geometryProjection'>,
  label = 'Move',
): Op[] {
  const descriptorOf = nodeDescriptors(scene, poseDescriptorOf(deps?.poseDescriptor));
  const frame = scenePoseFrame(scene);
  const claimed = new Set<NodeId>();
  const ops: Op[] = [];
  for (const { ids, dx, dy, lead: given } of moves) {
    // A move that goes nowhere claims nothing, so another entry sharing its sources still moves them.
    if (dx === 0 && dy === 0) continue;
    const sources = moveSources(scene, ids);
    const targets = translateTargets(scene, frame, sources).filter((id) => !claimed.has(id));
    for (const id of targets) claimed.add(id);
    // The first one leads the rest, as in a drag: each is moved by its world change.
    const first = leadingTarget(sources, targets);
    const lead = given ?? (first === undefined ? undefined : translateLead(frame, descriptorOf(first), first, dx, dy));
    ops.push(...translateNodeOps(
      scene,
      targets,
      (id) => {
        const own = storedDelta(frame, descriptorOf(id), id, dx, dy);
        if (own === null || !lead) return own;
        const stored = leadUnder(frame.pc, frame.parentWorld(id), lead);
        return stored ? { ...own, lead: stored } : own;
      },
      descriptorOf,
      deps?.geometryProjection,
      label,
    ));
  }
  // A move carrying any pose past the double range cannot land, so none of it does.
  return ops.every((op) => op.name !== 'transform' || finiteThroughout((op.args as { to: unknown }).to)) ? ops : [];
}

/**
 * Move `ids` by `delta` the way a drag of them commits ({@link moveNodesOps}),
 * finished by the `transformFollowers` and committed as one undo entry through
 * `applyOps`, else the scene. Inside an open `scene.batch` it joins that
 * batch's entry. Returns whether anything moved. A caller running as an
 * action declares {@link MOVE_NODES_REQUIRES}.
 */
export function moveNodes(
  deps: ActionDeps,
  ids: readonly string[],
  delta: { dx: number; dy: number },
  label = 'Move',
): boolean {
  const scene = deps.scene as AnyScene | undefined;
  if (!scene) return false;
  const ops = moveNodesOps(scene, ids, delta, deps, label);
  return ops.length > 0 && commitTransformOps(deps, ops, label);
}
