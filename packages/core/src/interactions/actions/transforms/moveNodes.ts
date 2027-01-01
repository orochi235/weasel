import type { ActionDeps } from '@weasel-js/routing';
import {
  leadUnder, translatePoseViaDescriptor, type PoseDescriptor, type TranslateLead,
} from 'core/geometry/poseDescriptor';
import { createSetPoseOp } from 'core/ops/setPose';
import { sameValue } from 'core/scene/posing/sameValue';
import { finiteThroughout } from './finiteFrame';
import type { Op } from 'core/ops/types';
import type { NodeId } from 'core/scene/types';
import { createGeometryDataOp, translationTaken, type GeometryProjection } from './geometryProjection';
import { nodeDescriptors, poseDescriptorOf } from '../depTypes/poseDescriptorDep';
import { scenePoseFrame, type PoseFrame } from './poseFrame';
import { composesFrames } from 'core/scene/posing/composeFrame';
import { moveSources, rootsAmong, storedDelta, subtreeIds, translateTargets } from '../targets/selectionSubtree';
import { commitTransformOps } from './transformFinish';
import { planeOf } from '../planes/planeInput';
import { planeScaleBetween } from '../planes/planeScale';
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
  'scene', 'operands', 'applyOps', 'poseDescriptor', 'geometryProjection', 'transformFollowers', 'view',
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
    const m = translationTaken(descriptorOf(id), from, to, l.dx, l.dy, l.lead);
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
  deps?: Pick<ActionDeps, 'poseDescriptor' | 'geometryProjection' | 'view'>,
  label = 'Move',
): Op[] {
  return moveEachOps(scene, [{ ids, ...delta }], deps, label);
}

/** One step of {@link moveEachOps}: the nodes to move, and the delta to move them by. */
export interface MoveEntry {
  ids: readonly string[];
  dx: number;
  dy: number;
  lead?: TranslateLead<unknown> | undefined;
  /** Where the delta is measured. Defaults to the leading node's plane. */
  space?: 'plane' | 'camera';
}

/**
 * The ops that move each entry of `moves` by its own delta, each as
 * {@link moveNodesOps} moves it. An entry's delta is measured in the plane of its leading node's layer, and a node it
 * reaches on another parallax plane takes it carried into its own (`deps.view`), with the lead only where its step is
 * the leader's. Every node takes the world delta of the first
 * entry that reaches it, whether that entry names it, holds it, or carries it
 * in a frame, so a child named after its moving group moves with the group and
 * one named before it keeps its own delta. A move that goes nowhere reaches
 * nothing, so another entry sharing its sources still moves them. A node is
 * written only where its delta differs from that of the frame it is stored in,
 * by the difference, in that frame. Every pose is read before any op is
 * applied. None when a pose would leave the double range.
 */
export function moveEachOps(
  scene: AnyScene,
  moves: readonly MoveEntry[],
  deps?: Pick<ActionDeps, 'poseDescriptor' | 'geometryProjection' | 'view'>,
  label = 'Move',
): Op[] {
  const descriptorOf = nodeDescriptors(scene, poseDescriptorOf(deps?.poseDescriptor));
  const frame = scenePoseFrame(scene);
  const reached = reachedByEntry(scene, moves);
  // Asked with `in`: a dispatcher's dev deps bag throws on reading a dep its action did not declare.
  const deltaIn = entryDeltas(scene, moves, reached, deps !== undefined && 'view' in deps ? deps.view : undefined);
  const ops: Op[] = [];
  moves.forEach(({ lead: given }, entry) => {
    const own = reached.nodes[entry]!;
    if (own.length === 0) return;
    // Each node this entry reached whose stored frame does not carry it there: stored in no moving frame, or in one
    // moving by another delta.
    const written: { id: NodeId; dx: number; dy: number; under: boolean }[] = [];
    // A frame carries what is stored in it only under a composition that composes frames.
    const carries = composesFrames(frame.pc);
    for (const id of own) {
      const d = deltaIn(entry, id);
      const storedIn = carries ? frame.frame(id) : null;
      const by = storedIn === null ? undefined : reached.entryOf.get(storedIn);
      const carrier = by === undefined ? undefined : deltaIn(by, storedIn!);
      if (carrier === undefined) written.push({ id, ...d, under: false });
      else if (carrier.dx !== d.dx || carrier.dy !== d.dy) written.push({ id, dx: d.dx - carrier.dx, dy: d.dy - carrier.dy, under: true });
    }
    // The first one leads the rest, as in a drag: each is moved by its world change.
    const sources = reached.sources[entry]!;
    const first = leadingTarget(sources, written.filter((w) => !w.under).map((w) => w.id));
    const leadStep = first === undefined ? undefined : deltaIn(entry, first);
    const lead = given ?? (first === undefined ? undefined : translateLead(frame, descriptorOf(first), first, leadStep!.dx, leadStep!.dy));
    const byId = new Map(written.map((w) => [w.id, w]));
    // One by one: a spread into `push` passes every op as an argument, and a large enough selection passes the
    // runtime's argument limit.
    for (const op of translateNodeOps(
      scene,
      written.map((w) => w.id),
      (id) => {
        const w = byId.get(id)!;
        const stored = storedDelta(frame, descriptorOf(id), id, w.dx, w.dy);
        // A node its moving frame already carries part of the way takes the rest as a plain translation: the lead
        // is a world change for the whole delta. So does one on another plane, whose step is not the lead's.
        if (stored === null || !lead || w.under || w.dx !== leadStep?.dx || w.dy !== leadStep.dy) return stored;
        const under = leadUnder(frame.pc, frame.parentWorld(id), lead);
        return under ? { ...stored, lead: under } : stored;
      },
      descriptorOf,
      deps?.geometryProjection,
      label,
    )) ops.push(op);
  });
  // A move carrying any pose past the double range cannot land, so none of it does.
  return ops.every((op) => op.name !== 'transform' || finiteThroughout((op.args as { to: unknown }).to)) ? ops : [];
}

/** Each entry's step for each node it reaches, in the world that node's layer stores it in: the entry's `(dx, dy)` is
 *  measured in its leading node's plane, and a node on another plane takes it scaled into its own, as a drag carries
 *  it. Without a `view` every node takes the entry's step as it is. */
function entryDeltas(
  scene: AnyScene,
  moves: readonly MoveEntry[],
  reached: { sources: string[][]; nodes: NodeId[][] },
  view: unknown,
): (entry: number, id: NodeId) => { dx: number; dy: number } {
  const layerOf = (id: string | undefined) => (id === undefined ? undefined : scene.get(id as NodeId)?.layer as string | undefined);
  const leadLayers = moves.map(({ space }, entry) => space === 'camera' ? undefined : layerOf(leadingTarget(reached.sources[entry]!, reached.nodes[entry]!)));
  return (entry, id) => {
    const { dx, dy, space } = moves[entry]!;
    const layer = layerOf(id);
    const k = space === 'camera'
      ? layer === undefined ? null : planeOf(view, layer, scene.layers)?.scale ?? null
      : planeScaleBetween(view, scene, leadLayers[entry], layer);
    return k === null ? { dx, dy } : { dx: dx * k.x, dy: dy * k.y };
  };
}

/** For each entry of `moves`, its move sources and the nodes it is the first to reach (each root among its sources
 *  and everything under one, a parent ahead of its children), and which entry reached each node. An entry that goes
 *  nowhere reaches none: a zero offset goes somewhere when its lead changes the pose, as a 3D host's move along the
 *  camera ray does with no offset on screen. */
function reachedByEntry(
  scene: AnyScene,
  moves: readonly MoveEntry[],
): { sources: string[][]; nodes: NodeId[][]; entryOf: Map<NodeId, number> } {
  const entryOf = new Map<NodeId, number>();
  const sources: string[][] = [];
  const nodes: NodeId[][] = [];
  moves.forEach(({ ids, dx, dy, lead }, entry) => {
    const own: NodeId[] = [];
    nodes.push(own);
    if (dx === 0 && dy === 0 && (lead === undefined || sameValue(lead.from, lead.to))) {
      sources.push([]);
      return;
    }
    const src = moveSources(scene, ids);
    sources.push(src);
    for (const root of rootsAmong(scene, src)) {
      for (const id of subtreeIds(scene, root)) {
        if (entryOf.has(id)) continue;
        entryOf.set(id, entry);
        own.push(id);
      }
    }
  });
  return { sources, nodes, entryOf };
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
