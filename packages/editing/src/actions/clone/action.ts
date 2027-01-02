import type { PreviewData } from '@weasel-js/routing';
import { dragPresentation } from '../dragPresentation';
/**
 * `cloneAction` — ongoing Action descriptor for alt-drag clone. Nothing is
 * written before the commit, so a cancel only clears the preview.
 *
 * The action does not gate on a modifier: it runs whenever the dispatcher
 * routes to it, and the binding that names it carries the `alt` requirement.
 */

import type { Action, BindingOptions, InvocationCtx, OngoingHandle, OngoingOverlay } from '@weasel-js/routing';
import type { OperandsDep, CloneEnd } from '@weasel-js/core/engine';
import type { NodeId, Op } from '@weasel-js/core';
import { defaultCommitAdapter, operandMethods, planeToPlane, translatePoseViaDescriptor, type TranslateLead, SNAP_ROLES } from '@weasel-js/core/engine';
import { runBehaviorCancel, runBehaviorSettled, copyOps, copyRefusal, type ContainerRefusal, effectivePose, inPlane, planeOf, carryPose, selectionLayer, recordTransform, forgetTransform, quantizedShape, sameValue } from '@weasel-js/core';
import { captureClone, landed, landedInPlane, landedWorld, poseInPlane, rootOf, translationOf, type CloneDelta, type CloneScratch } from './scratch';
import { startCloneBehaviors, type CloneBehaviors } from './behaviors';
import { cancelQuietly } from '../../cancelQuietly';
import { acceptFrame, releaseFrameAt } from '../endRun';
import { snappedDelta } from '../move/dragSnap';
import { copiesLocked } from '../lockedWrites';
import { containerBounds, refusalOverlays } from '../move/refusal';
import { createEmitter } from '@weasel-js/registry';
import { onPressedBody } from '../move/selectPressedBody';
import { landedData } from '../move/commit/geometryData';
import * as coreOps from '@weasel-js/core/ops';

type Placement = Parameters<CloneEnd['copyOps']>[0];

/** How far copies land from their sources, and the world change of the one that leads. */
interface CopyRepeat {
  readonly dx: number;
  readonly dy: number;
  readonly lead?: TranslateLead<unknown>;
}

/** The layer the copy of `id`, under `root`, goes on when `root`'s goes into `parent`, as `copyOps` picks it. */
function copyLayer(scratch: CloneScratch, id: NodeId, root: NodeId, parent: NodeId | null): string {
  const { scene } = scratch;
  const own = scene.get(id)!.layer;
  const into = parent === null ? undefined : scene.get(parent)?.layer;
  if (into === undefined) return own;
  const rank = (layer: string): number => scene.layers.findIndex((l) => l.id === layer);
  return own === scene.get(root)?.layer || rank(own) < rank(into) ? into : own;
}

/** `pose`, `id`'s in the world of layer `from`, in the world of layer `to`. */
function acrossLayers(scratch: CloneScratch, id: NodeId, pose: unknown, from: string, to: string): unknown {
  return from === to ? pose : carryPose(scratch.descriptorOf(id), pose, planeToPlane(planeOf(scratch.view, from), planeOf(scratch.view, to)));
}

/** Where `placement` poses the copy of `root`, in the world of the layer `root` is on, or undefined where it gives none. */
function placedWorld(scratch: CloneScratch, root: NodeId, placement: Placement): unknown {
  const placed = placement.poses.get(root);
  const node = scratch.scene.get(root);
  if (placed === undefined || !node) return undefined;
  return acrossLayers(scratch, root, placed, copyLayer(scratch, root, root, placement.parentId as NodeId | null), node.layer);
}

/** How far a placement moves the copy of `root` from where the drag alone leaves it, in world. */
function placementShift(
  scratch: CloneScratch, root: NodeId, placement: Placement, delta: CloneDelta,
): CopyRepeat {
  const placed = placedWorld(scratch, root, placement);
  if (placed === undefined) return { dx: 0, dy: 0 };
  const d = scratch.descriptorOf(root);
  const dragged = landedWorld(scratch, root, delta) ?? translatePoseViaDescriptor(scratch.frame.world(root), delta.dx, delta.dy, d);
  const to = d.getBounds(placed);
  const from = d.getBounds(dragged);
  return { dx: to.x - from.x, dy: to.y - from.y, lead: { from: dragged, to: placed } };
}

/** The ops making the copies where the drag left them and selecting them;
 *  with a `placement`, each copied root goes under its parent instead, at its
 *  pose there when it has one. `null` when a copy would land in a singular
 *  frame, in a container that refuses it, or, with no placement, against a lock, so the clone refuses whole. */
function placedCopyOps(scratch: CloneScratch, selection: OperandsDep, placement?: Placement): Op[] | null {
  if (placement === undefined && copiesLocked(scratch.scene, scratch.ids)) return null;
  const delta = scratch.currentDelta;
  const parent = placement?.parentId as NodeId | null | undefined;
  if (copyRefusal(scratch.scene, scratch.ids, scratch.canDropInto, parent)) return null;
  let refused = false;
  const kept = (pose: unknown, fallback: unknown): unknown => {
    if (pose !== null) return pose;
    refused = true;
    return fallback;
  };
  const poseOf = (id: NodeId, node: { pose: unknown }, isRoot: boolean): unknown => {
    if (placement === undefined) {
      return scratch.originPoses.has(id) ? kept(landed(scratch, id, delta), node.pose) : node.pose;
    }
    const root = isRoot ? id : rootOf(scratch, id);
    const carried = (world: unknown): unknown =>
      acrossLayers(scratch, id, world, scratch.scene.get(id)!.layer, copyLayer(scratch, id, root, parent ?? null));
    if (isRoot) {
      const dragged = landedWorld(scratch, id, delta);
      const world = placement.poses.get(id) ?? (dragged === undefined ? node.pose : carried(dragged));
      return kept(scratch.frame.localUnder(parent ?? null, world), node.pose);
    }
    // An envelope's child is stored in the frame the envelope sits in, which is now `parent`'s, and lands
    // where the envelope's placement moves it.
    if (!scratch.originPoses.has(id)) return node.pose;
    const world = landedWorld(scratch, id, delta);
    if (world === undefined) return node.pose;
    const shift = placementShift(scratch, root, placement, delta);
    const moved = translatePoseViaDescriptor(world, shift.dx, shift.dy, scratch.descriptorOf(id), shift.lead);
    return kept(scratch.frame.localUnder(parent ?? null, carried(moved)), node.pose);
  };
  const { ops, copies } = copyOps(
    scratch.scene,
    scratch.ids,
    (id, node, isRoot) => {
      const pose = carriedBox(scratch, id, node.pose, poseOf(id, node, isRoot));
      return { pose, data: landedData(scratch.geometryProjection, scratch.descriptorOf(id), node, pose) };
    },
    'Clone',
    parent,
  );
  if (refused) return null;
  if (ops.length === 0) return [];
  return [...ops, coreOps.setSelection({ from: selection.get(), to: copies, label: 'Clone' })];
}

/** What an unplaced clone draws while the container its sources are in refuses the copies with a reason. */
function refusedOverlays(scratch: CloneScratch, { container: id, reason }: ContainerRefusal, pointer: { x: number; y: number }): OngoingOverlay[] {
  const bounds = containerBounds(scratch.scene, id, scratch.descriptorOf(id), (layer) => planeOf(scratch.view, layer));
  return refusalOverlays({ id, bounds, reason }, pointer);
}

/** Where the copy of `id` goes when `copyOps` stored it plain at `box`, a box fit to the path it derived, rather
 *  than at the pose it showed, which `landing` is worked out from: `box` moved as far as `landing` moves that pose. */
function carriedBox(scratch: CloneScratch, id: NodeId, box: unknown, landing: unknown): unknown {
  const stored = scratch.scene.get(id);
  if (stored === undefined || landing === null || landing === undefined || box === stored.pose) return landing;
  const shown = effectivePose(scratch.scene, stored);
  if (box === shown) return landing;
  const g = scratch.descriptorOf(id);
  const from = g.getBounds(shown);
  const to = g.getBounds(landing);
  return translatePoseViaDescriptor(box, to.x - from.x, to.y - from.y, g);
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

/** How far the copies sit from their sources, at `placement` or where the drag left them, when every root moved
 *  alike; else null. */
function placedOffset(scratch: CloneScratch, placement: Placement | undefined): CopyRepeat | null {
  if (!oneWorldScale(scratch)) return null;
  const delta = scratch.currentDelta;
  const first = scratch.ids.find((id) => scratch.originPoses.has(id));
  const to = first && ((placement && placedWorld(scratch, first, placement)) ?? landedWorld(scratch, first, delta));
  const led = first === undefined || to === undefined ? {} : { lead: { from: scratch.frame.world(first), to } };
  let offset: { dx: number; dy: number } | null = null;
  for (const root of scratch.ids) {
    const { dx, dy } = translationOf(scratch, root, delta);
    const shift = placement === undefined ? { dx: 0, dy: 0 } : placementShift(scratch, root, placement, delta);
    if (offset === null) offset = { dx: dx + shift.dx, dy: dy + shift.dy };
    else if (offset.dx !== dx + shift.dx || offset.dy !== dy + shift.dy) return null;
  }
  return offset && { ...offset, ...led };
}

/** Whether the drag leaves every copy over its source. */
function overSources(scratch: CloneScratch): boolean {
  const { currentDelta: delta, originPoses } = scratch;
  return delta.dx === 0 && delta.dy === 0
    && [...delta.posed.keys()].every((id) => sameValue(originPoses.get(id), landedInPlane(scratch, id, delta)));
}

/** Commit the drag: a behavior's ops when one claims it, else the copies,
 *  which become the selection. Says whether anything was committed, and the
 *  offset Transform Again repeats: null unless the commit was copies that all
 *  moved by one offset. */
function commitClone(
  scratch: CloneScratch, behaviors: CloneBehaviors, selection: OperandsDep,
): { committed: boolean; repeat: CopyRepeat | null } {
  // False when a container refused the copies: the scene reverted them.
  const apply = (ops: Op[]): boolean => {
    if (!scratch.applyOps) return scratch.scene.applyBatch(ops, 'Clone', defaultCommitAdapter(scratch.scene, operandMethods(selection)));
    return scratch.applyOps(ops, 'Clone') !== false;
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
  if (overSources(scratch)) return { committed: false, repeat: null };
  const ops = placedCopyOps(scratch, selection);
  const committed = ops !== null && ops.length > 0 && apply(ops);
  return { committed, repeat: committed ? placedOffset(scratch, undefined) : null };
}

/**
 * Static descriptor for the `clone` Action. Copies each selected node, with
 * its subtree, to where the drag left it. One undo entry.
 */
// The pressed body is selected outside the plane seam, as move's is.
export const cloneAction: Action & { requires: string[] } = onPressedBody(inPlane({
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
  requires: ['operands', 'scene', 'applyOps', 'poseDescriptor', 'geometryProjection', 'canDropInto', 'boundsIncludeStroke', 'drawnBoxes', 'kitSettings', 'snap', 'hitAt', 'selection', 'enteredGroup'],
  invoker: {
    timing: 'ongoing',
    start: (ctx: InvocationCtx, opts?: BindingOptions): OngoingHandle => (() => {
        const selection = ctx.deps.operands;
        const scene = ctx.deps.scene;
        const applyOps = ctx.deps.applyOps;

        if (!selection || !scene) return null;

        const ids = selection.get();
        if (ids.length === 0) return null;

        const scratch = captureClone(ctx, scene, ids, applyOps);
        if (scratch === null) return null;
        const { snap, originPoses } = scratch;
        const behaviors = startCloneBehaviors(ctx, opts, scene, scratch.ids, originPoses, (id, delta) => landedInPlane(scratch, id, delta), (id, stored) => poseInPlane(scratch, id, stored));

        // The move the last frame was tried for, and the last whose frame was accepted; null until the first.
        let tried: InvocationCtx | null = null;
        let accepted: InvocationCtx | null = null;
        let presentation = dragPresentation();
        const show = (moveCtx: InvocationCtx): void => {
          tried = moveCtx;
          const prev = { delta: scratch.currentDelta, previews: scratch.previews, data: scratch.previewData, presentation };
          const next = acceptFrame(prev, { gctx: behaviors.gctx, key: 'current' }, moveCtx, () => {
            const { delta, presentation } = behaviors.shape(moveCtx, snappedDelta(snap, moveCtx));
            // A behavior holding a container places the copies in it, so the one they were copied in has no say.
            const refusal = behaviors.gctx.snap === null ? copyRefusal(scene, scratch.ids, scratch.canDropInto) : null;
            if (refusal) presentation.overlays.push(...refusedOverlays(scratch, refusal, moveCtx.world));
            const previews = new Map<NodeId, unknown>();
            const data = new Map<NodeId, PreviewData>();
            if (delta.dx === 0 && delta.dy === 0 && delta.posed.size === 0) return { delta, previews, data, presentation };
            // As the scene's quantize rule will store the copy, which shares its source's data.
            for (const id of scratch.originPoses.keys()) {
              const stored = landed(scratch, id, delta);
              // A copy in a singular frame has no stored pose, and the commit refuses it.
              if (stored === null || stored === undefined) continue;
              const node = scene.get(id);
              if (!node) continue;
              const projected = landedData(scratch.geometryProjection, scratch.descriptorOf(id), node, stored);
              const shape = quantizedShape(scene, { pose: stored, data: projected === undefined ? node.data : projected });
              previews.set(id, shape.pose);
              if (shape.data !== node.data) data.set(id, { base: node.data, value: shape.data });
            }
            return { delta, previews, data, presentation };
          }, (f) => f.previews);
          if (next !== prev) accepted = moveCtx;
          presentation = next.presentation;
          scratch.currentDelta = next.delta;
          scratch.previews = next.previews;
          scratch.previewData = next.data;
        };
        const shown = createEmitter();
        behaviors.gctx.refresh = () => {
          if (!accepted) return;
          show(accepted);
          shown.emit();
        };

        return {
          kind: 'clone',
          cursor: () => presentation.cursor,
          overlay: () => presentation.overlays.length ? presentation.overlays : null,
          previewOpaqueIds: () => presentation.opaque.size ? presentation.opaque : null,
          autoPan: true,
          // The source stays visible at its committed pose; the ghost appears
          // at the drag target.
          previewHidesSource: false,
          onMove(moveCtx: InvocationCtx): void {
            if (!moveCtx.drag) return;
            show(moveCtx);
          },
          subscribe: (changed) => shown.subscribe(changed),
          onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
            let committed = false;
            // Whether the behaviors were told the gesture ended, by onEnd or onCancel.
            let told = false;
            try {
              const last = reason === 'commit' ? releaseFrameAt({ press: ctx, tried, accepted }, endCtx) : null;
              if (last) show(last);
              told = true;
              // A press that never moved makes no clone, so its behaviors are canceled. One that moved asks them
              // for the commit even back at a zero delta: a container can take a copy at its source's position.
              if (reason === 'commit' && tried !== null) {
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
                scratch.previewData.clear();
                runBehaviorSettled(behaviors.list, behaviors.gctx, committed);
              }
            }
          },
          previewIds: () => scratch.previews.keys(),
          previewPose: (id: string) => scratch.previews.get(id as NodeId) ?? null,
          previewData: (id: string) => scratch.previewData.get(id as NodeId),
        };
    })() ?? {},
  },
  enabled: () => true,
}, selectionLayer));
