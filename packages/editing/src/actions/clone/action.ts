/**
 * `cloneAction` — ongoing Action descriptor for alt-drag clone. Nothing is
 * written before the commit, so a cancel only clears the preview.
 *
 * The action does not gate on a modifier: it runs whenever the dispatcher
 * routes to it, and the binding that names it carries the `alt` requirement.
 */

import type { Action, BindingOptions, InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { OperandsDep, CloneEnd } from '@weasel-js/core/engine';
import type { Scene, NodeId, Op } from '@weasel-js/core';
import { defaultCommitAdapter, operandMethods, nodeDescriptors, poseDescriptorForGesture, poseDescriptorOf, translatePoseViaDescriptor, type GeometryProjection, type PoseDescriptor, type TranslateLead, scenePoseFrame, type PoseFrame, SNAP_ROLES } from '@weasel-js/core/engine';
import { runBehaviorCancel, runBehaviorSettled, copyOps, derivedSources, moveSources, rootsAmong, subtreeIds, translateTargets, carryPose, invertPlane, inPlane, planeOf, selectionLayer, recordTransform, forgetTransform, quantizedPreview } from '@weasel-js/core';
import { startCloneBehaviors, type CloneBehaviors } from './behaviors';
import { acceptFrame, cancelQuietly, releaseMoved } from '../endRun';
import { beginDragSnap, snapLanding, snappedDelta, type DragSnap } from '../move/dragSnap';
import { copiesLocked } from '../lockedWrites';
import { createEmitter } from '@weasel-js/registry';
import { startOnPressedBody } from '../move/selectPressedBody';
import { landedData } from '../move/commit/geometryData';
import * as coreOps from '@weasel-js/core/ops';

interface CloneScratch {
  /** The selected ids a copy starts from; each brings its subtree. */
  ids: NodeId[];
  scene: Scene<unknown, string, unknown>;
  descriptorOf: (id: NodeId) => PoseDescriptor<unknown>;
  /** World reads and local writes over the scene's composition strategy. */
  frame: PoseFrame<unknown>;
  /** Origin poses captured at drag start, in world — the frame the drag
   *  delta is expressed in, and the plane the edit is measured in. The copy
   *  keeps its source's parent and layer, so each translated result is
   *  carried back to that layer's plane and stored in that same frame.
   *  Holds every node the copy moves itself: a node stored in a copied frame
   *  is absent, because the copy of that frame carries it. */
  originPoses: Map<NodeId, unknown>;
  /** Moved nodes whose copy is not shown moved: a pose derived from nothing the copy moves, as a label on a wire
   *  left behind is, stays with its originals. */
  unmoved: ReadonlySet<NodeId>;
  /** The copied root each node copied because a copy derives from it was copied for. */
  sourceRoots: ReadonlyMap<NodeId, NodeId>;
  /** The view the invocation started with, read for `planeOf`. */
  view: unknown;
  /** The drag's snapping, whose landing the first copy takes exactly. */
  snap: DragSnap;
  /** The first copy's change for the last delta asked about, which leads the rest. */
  led: { readonly dx: number; readonly dy: number; readonly landing: unknown; readonly lead: TranslateLead<unknown> } | null;
  /** Running drag delta — updated each onMove, applied once at commit. */
  currentDelta: { dx: number; dy: number };
  /** Preview poses keyed by the original's id: the copies have no ids yet. */
  previews: Map<NodeId, unknown>;
  /** The data each preview is shown with, worked out as it is asked for. */
  previewData: Map<NodeId, unknown>;
  geometryProjection: GeometryProjection | undefined;
  /** Optional consumer commit hook captured at gesture start. When present,
   *  the insert ops route through it instead of `scene.applyBatch`. */
  applyOps?: (ops: Op[], label: string) => void;
}

/** The ids of `origins` whose pose derives from an id list holding nothing a copy moves. */
function unmovedCopies(scene: Scene<unknown, string, unknown>, origins: ReadonlyMap<NodeId, unknown>): Set<NodeId> {
  const out = new Set<NodeId>();
  for (const id of origins.keys()) {
    const node = scene.get(id);
    if (node?.derivePose !== undefined && Array.isArray(node.dependsOn) && !moveSources(scene, [id]).some((s) => origins.has(s as NodeId))) out.add(id);
  }
  return out;
}

/** For each node copied because a copy under one of `roots` derives from it, and what it holds, that root. */
function sourceRootsOf(scene: Scene<unknown, string, unknown>, roots: readonly NodeId[]): Map<NodeId, NodeId> {
  const out = new Map<NodeId, NodeId>();
  for (const root of roots) {
    for (const source of derivedSources(scene, [root])) {
      for (const id of subtreeIds(scene, source)) if (!out.has(id)) out.set(id, root);
    }
  }
  return out;
}

/** How a drag of `(dx, dy)` moves the first copy, in the edited plane: what every other copy is moved by, as in a move. */
function leadOf(scratch: CloneScratch, dx: number, dy: number): TranslateLead<unknown> | undefined {
  const landing = snapLanding(scratch.snap, dx, dy);
  const last = scratch.led;
  if (last && last.dx === dx && last.dy === dy && last.landing === landing) return last.lead;
  const first = scratch.ids.find((id) => scratch.originPoses.has(id));
  if (first === undefined) return undefined;
  const from = scratch.originPoses.get(first);
  const lead = { from, to: translatePoseViaDescriptor(from, dx, dy, scratch.descriptorOf(first), undefined, landing) };
  scratch.led = { dx, dy, landing, lead };
  return lead;
}

/** Where the copy of `id` lands for a drag of `(dx, dy)`, in the edited plane. */
function landedInPlane(scratch: CloneScratch, id: NodeId, dx: number, dy: number): unknown {
  const origin = scratch.originPoses.get(id);
  return origin === undefined
    ? undefined
    : translatePoseViaDescriptor(origin, dx, dy, scratch.descriptorOf(id), leadOf(scratch, dx, dy));
}

/** Where the copy of `id` lands for a drag of `(dx, dy)`, in world. */
function landedWorld(scratch: CloneScratch, id: NodeId, dx: number, dy: number): unknown {
  const moved = landedInPlane(scratch, id, dx, dy);
  const node = scratch.scene.get(id);
  if (moved === undefined || !node) return undefined;
  return carryPose(scratch.descriptorOf(id), moved, planeOf(scratch.view, node.layer));
}

/** Where the copy of `id` lands for a drag of `(dx, dy)`, as stored: `null` in a singular frame. */
function landed(scratch: CloneScratch, id: NodeId, dx: number, dy: number): unknown {
  const world = landedWorld(scratch, id, dx, dy);
  return world === undefined ? undefined : scratch.frame.local(id, world);
}

/** The copied root `id` is under, or holds. */
function rootOf(scratch: CloneScratch, id: NodeId): NodeId {
  const roots = new Set(scratch.ids);
  let at: NodeId | null = id;
  while (at !== null && !roots.has(at)) at = scratch.scene.get(at)?.parent ?? null;
  return at ?? id;
}

type Placement = Parameters<CloneEnd['copyOps']>[0];

/** How far copies land from their sources, and the world change of the one that leads. */
interface CopyRepeat {
  readonly dx: number;
  readonly dy: number;
  readonly lead?: TranslateLead<unknown>;
}

/** How far a placement moves the copy of `root` from where the drag alone leaves it, in world. */
function placementShift(
  scratch: CloneScratch, root: NodeId, placement: Placement, dx: number, dy: number,
): CopyRepeat {
  const placed = placement.poses.get(root);
  if (placed === undefined) return { dx: 0, dy: 0 };
  const d = scratch.descriptorOf(root);
  const dragged = landedWorld(scratch, root, dx, dy) ?? translatePoseViaDescriptor(scratch.frame.world(root), dx, dy, d);
  const to = d.getBounds(placed);
  const from = d.getBounds(dragged);
  return { dx: to.x - from.x, dy: to.y - from.y, lead: { from: dragged, to: placed } };
}

/** The ops making the copies where the drag left them and selecting them;
 *  with a `placement`, each copied root goes under its parent instead, at its
 *  pose there when it has one. `null` when a copy would land in a singular
 *  frame or, with no placement, against a lock, so the clone refuses whole. */
function placedCopyOps(scratch: CloneScratch, selection: OperandsDep, placement?: Placement): Op[] | null {
  if (placement === undefined && copiesLocked(scratch.scene, scratch.ids)) return null;
  const { dx, dy } = scratch.currentDelta;
  const parent = placement?.parentId as NodeId | null | undefined;
  let refused = false;
  const kept = (pose: unknown, fallback: unknown): unknown => {
    if (pose !== null) return pose;
    refused = true;
    return fallback;
  };
  const poseOf = (id: NodeId, node: { pose: unknown }, isRoot: boolean, source: boolean): unknown => {
    if (placement === undefined) {
      return scratch.originPoses.has(id) ? kept(landed(scratch, id, dx, dy), node.pose) : node.pose;
    }
    // What a copy derives from keeps its own parent, and moves as far as the copy it serves.
    if (source) {
      const world = scratch.originPoses.has(id) ? landedWorld(scratch, id, dx, dy) : undefined;
      if (world === undefined) return node.pose;
      const shift = placementShift(scratch, scratch.sourceRoots.get(id) ?? id, placement, dx, dy);
      return kept(scratch.frame.local(id, translatePoseViaDescriptor(world, shift.dx, shift.dy, scratch.descriptorOf(id), shift.lead)), node.pose);
    }
    if (isRoot) {
      const world = placement.poses.get(id) ?? landedWorld(scratch, id, dx, dy) ?? node.pose;
      return kept(scratch.frame.localUnder(parent ?? null, world), node.pose);
    }
    // An envelope's child is stored in the frame the envelope sits in, which is now `parent`'s, and lands
    // where the envelope's placement moves it.
    if (!scratch.originPoses.has(id)) return node.pose;
    const world = landedWorld(scratch, id, dx, dy);
    if (world === undefined) return node.pose;
    const shift = placementShift(scratch, rootOf(scratch, id), placement, dx, dy);
    return kept(scratch.frame.localUnder(parent ?? null, translatePoseViaDescriptor(world, shift.dx, shift.dy, scratch.descriptorOf(id), shift.lead)), node.pose);
  };
  const { ops, copies } = copyOps(
    scratch.scene,
    scratch.ids,
    (id, node, isRoot, source) => {
      const pose = poseOf(id, node, isRoot, source);
      return { pose, data: landedData(scratch.geometryProjection, scratch.descriptorOf(id), node, pose) };
    },
    'Clone',
    parent,
  );
  if (refused) return null;
  if (ops.length === 0) return [];
  return [...ops, coreOps.setSelection({ from: selection.get(), to: copies, label: 'Clone' })];
}

/** The data the previewed copy of `id` is shown with, or null for its source's. */
function previewDataOf(scratch: CloneScratch, id: NodeId): unknown {
  const node = scratch.scene.get(id);
  if (!node || !scratch.previews.has(id)) return null;
  if (!scratch.previewData.has(id)) {
    scratch.previewData.set(id, landedData(scratch.geometryProjection, scratch.descriptorOf(id), node, scratch.previews.get(id)) ?? null);
  }
  return scratch.previewData.get(id);
}

/** Whether every copied root sits on a layer the view scales as it does the first: a drag moves each copy by
 *  one world offset only then. */
function oneWorldScale(scratch: CloneScratch): boolean {
  let first: { x: number; y: number } | undefined;
  for (const id of scratch.ids) {
    const node = scratch.scene.get(id);
    if (!node) continue;
    const scale = planeOf(scratch.view, node.layer)?.scale ?? { x: 1, y: 1 };
    if (first === undefined) first = scale;
    else if (scale.x !== first.x || scale.y !== first.y) return false;
  }
  return true;
}

/** How far the copies a `placement` lands sit from their sources, when every root moved alike; else null. */
function placedOffset(scratch: CloneScratch, placement: Placement | undefined): CopyRepeat | null {
  if (!oneWorldScale(scratch)) return null;
  const { dx, dy } = scratch.currentDelta;
  const first = scratch.ids.find((id) => scratch.originPoses.has(id));
  const to = first && (placement?.poses.get(first) ?? landedWorld(scratch, first, dx, dy));
  const led = first === undefined || to === undefined ? {} : { lead: { from: scratch.frame.world(first), to } };
  if (placement === undefined) return { dx, dy, ...led };
  let offset: { dx: number; dy: number } | null = null;
  for (const root of scratch.ids) {
    const shift = placementShift(scratch, root, placement, dx, dy);
    if (offset === null) offset = { dx: dx + shift.dx, dy: dy + shift.dy };
    else if (offset.dx !== dx + shift.dx || offset.dy !== dy + shift.dy) return null;
  }
  return offset && { ...offset, ...led };
}

/** Commit the drag: a behavior's ops when one claims it, else the copies,
 *  which become the selection. Says whether anything was committed, and the
 *  offset Transform Again repeats: null unless the commit was copies that all
 *  moved by one offset. */
function commitClone(
  scratch: CloneScratch, behaviors: CloneBehaviors, selection: OperandsDep,
): { committed: boolean; repeat: CopyRepeat | null } {
  const { dx, dy } = scratch.currentDelta;
  // False when a container refused the copies: the scene reverted them.
  const apply = (ops: Op[]): boolean => {
    if (!scratch.applyOps) return scratch.scene.applyBatch(ops, 'Clone', defaultCommitAdapter(scratch.scene, operandMethods(selection)));
    scratch.applyOps(ops, 'Clone');
    return true;
  };
  const made = new Map<Op[], Placement>();
  const answer = behaviors.end(scratch.currentDelta, (placement) => {
    const ops = placedCopyOps(scratch, selection, placement);
    if (ops !== null) made.set(ops, placement);
    return ops;
  });
  if (answer === null) return { committed: false, repeat: null };
  if (answer !== undefined) {
    if (answer.length === 0) return { committed: true, repeat: null };
    const committed = apply(answer);
    return { committed, repeat: committed && made.has(answer) ? placedOffset(scratch, made.get(answer)) : null };
  }
  // A free copy over its source is no copy.
  if (dx === 0 && dy === 0) return { committed: false, repeat: null };
  const ops = placedCopyOps(scratch, selection);
  const committed = ops !== null && ops.length > 0 && apply(ops);
  return { committed, repeat: committed ? placedOffset(scratch, undefined) : null };
}

/**
 * Static descriptor for the `clone` Action. Copies each selected node, with
 * its subtree, to where the drag left it. One undo entry.
 */
export const cloneAction: Action & { requires: string[] } = inPlane({
  id: 'clone',
  label: 'Clone',
  // No default binding: a bare `{ kind: 'drag' }` would clone a non-empty
  // selection on any drag no tool claimed. Alt-drag on a body binds it
  // (`selectionMoveBindings`, the `move` preset).
  // The platform's duplicate cursor. The `move` preset binds clone behind
  // `mods: { alt: true }`, so the pump shows this only while Alt is down.
  cursor: 'copy',
  activeCursor: 'copy',
  eligible: { capability: ['scene.edit', 'node.select'] },
  modifierRoles: SNAP_ROLES,
  requires: ['operands', 'scene', 'applyOps', 'poseDescriptor', 'geometryProjection', 'boundsIncludeStroke', 'drawnBoxes', 'kitSettings', 'snap', 'hitAt', 'selection', 'enteredGroup'],
  invoker: {
    timing: 'ongoing',
    start: (ctx: InvocationCtx, opts?: BindingOptions): OngoingHandle => startOnPressedBody(ctx, () => {
        const selection = ctx.deps.operands;
        const scene = ctx.deps.scene;
        const applyOps = ctx.deps.applyOps;

        if (!selection || !scene) return null;

        const ids = selection.get();
        if (ids.length === 0) return null;

        // Capture origin poses once at drag start.
        const frame = scenePoseFrame(scene);
        const originPoses = new Map<NodeId, unknown>();
        const descriptorOf = nodeDescriptors(scene, poseDescriptorForGesture(poseDescriptorOf(ctx.deps.poseDescriptor)));
        const roots = rootsAmong(scene, ids);
        // What a copy derives from is copied and moved with it, so the copy lands where the drag leaves it.
        for (const id of translateTargets(scene, frame, [...ids, ...derivedSources(scene, ids)])) {
          const node = scene.get(id);
          if (node === undefined) continue;
          const toEdited = invertPlane(planeOf(ctx.deps.view, node.layer));
          originPoses.set(id, carryPose(descriptorOf(id), frame.world(id), toEdited));
        }

        if (originPoses.size === 0) return null;

        // The source stays put, so it is something the copy can line up with.
        const snap = beginDragSnap(ctx, roots, []);
        const scratch: CloneScratch = {
          ids: roots,
          scene,
          descriptorOf,
          frame,
          originPoses,
          unmoved: unmovedCopies(scene, originPoses),
          sourceRoots: sourceRootsOf(scene, roots),
          view: ctx.deps.view,
          snap,
          led: null,
          currentDelta: { dx: 0, dy: 0 },
          previews: new Map<NodeId, unknown>(),
          previewData: new Map<NodeId, unknown>(),
          geometryProjection: ctx.deps.geometryProjection,
          applyOps,
        };
        const behaviors = startCloneBehaviors(ctx, opts, scene, scratch.ids, originPoses, (id, dx, dy) => landedInPlane(scratch, id, dx, dy));

        const show = (moveCtx: InvocationCtx): void => {
          const next = acceptFrame({ delta: scratch.currentDelta, previews: scratch.previews }, behaviors.gctx, moveCtx, () => {
            const delta = behaviors.shape(moveCtx, snappedDelta(snap, moveCtx));
            const previews = new Map<NodeId, unknown>();
            if (delta.dx === 0 && delta.dy === 0) return { delta, previews };
            // As the scene's quantize rule will store the copy, which shares its source's data.
            for (const id of scratch.originPoses.keys()) {
              if (scratch.unmoved.has(id)) continue;
              const stored = landed(scratch, id, delta.dx, delta.dy);
              // A copy in a singular frame has no stored pose, and the commit refuses it.
              if (stored === null || stored === undefined) continue;
              previews.set(id, quantizedPreview(scene, id, stored));
            }
            return { delta, previews };
          }, (f) => f.previews);
          scratch.currentDelta = next.delta;
          scratch.previews = next.previews;
          scratch.previewData.clear();
        };
        let lastMove: InvocationCtx | null = null;
        const shown = createEmitter();
        behaviors.gctx.refresh = () => {
          if (!lastMove) return;
          show(lastMove);
          shown.emit();
        };

        return {
          kind: 'clone',
          autoPan: true,
          // The source stays visible at its committed pose; the ghost appears
          // at the drag target.
          previewHidesSource: false,
          onMove(moveCtx: InvocationCtx): void {
            if (!moveCtx.drag) return;
            lastMove = moveCtx;
            show(moveCtx);
          },
          subscribe: (changed) => shown.subscribe(changed),
          onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            let committed = false;
            // Whether the behaviors were told the gesture ended, by onEnd or onCancel.
            let told = false;
            try {
              if (reason === 'commit' && endCtx.drag && releaseMoved(lastMove ?? ctx, endCtx, lastMove !== null)) {
                lastMove = endCtx;
                show(endCtx);
              }
              told = true;
              // A press that never moved makes no clone, so its behaviors are canceled. One that moved asks them
              // for the commit even back at a zero delta: a container can take a copy at its source's position.
              if (reason === 'commit' && lastMove !== null) {
                const commit = commitClone(scratch, behaviors, selection);
                committed = commit.committed;
                if (commit.repeat) recordTransform(scene, { kind: 'duplicate', ...commit.repeat }, selection.get());
                else if (committed) forgetTransform(scene);
              } else runBehaviorCancel(behaviors.list, behaviors.gctx);
            } catch (err) {
              // A release whose last frame threw cancels the behaviors, so what they started ends with the gesture.
              if (!told) cancelQuietly(behaviors.list, behaviors.gctx);
              throw err;
            } finally {
              behaviors.gctx.refresh = undefined;
              try {
                snap.snap?.end();
              } finally {
                scratch.previews.clear();
                runBehaviorSettled(behaviors.list, behaviors.gctx, committed);
              }
            }
          },
          previewIds: () => scratch.previews.keys(),
          previewPose: (id: string) => scratch.previews.get(id as NodeId) ?? null,
          previewData: (id: string) => previewDataOf(scratch, id as NodeId),
        };
    }),
  },
  enabled: () => true,
}, selectionLayer);
