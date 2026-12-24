/**
 * `lassoSelectAction` — ongoing Action descriptor for polygon lasso selection.
 *
 * A move adds a vertex unless it is closer than the binding's
 * `params.minVertexSpacing` (default 2 screen px) to the last one. The commit
 * hit-tests the polygon with `dep.hitTestLasso(polygon, mode)` — `mode` from
 * the binding's `params.mode`, default `'intersect'` — falling back to the
 * polygon's AABB via `dep.hitTestArea(bounds)`. Shift extends the selection.
 * Always transient: no undo entry.
 *
 * `opts.behaviors` (`LassoSelectBehavior[]`) run over a `GestureContext`
 * whose `origin.get('gesture')` is the start pose, whose scratch holds the
 * vertices under `LASSO_VERTICES`, and whose adapter answers selection and
 * hit-testing from the `lassoSelect` dep. `onEnd` is first-non-undefined-wins:
 * `Op[]` is applied in place of the default selection, `null` aborts, and
 * all-`undefined` falls through to it. A behavior's ops are applied
 * transiently too.
 */

import { gestureReaders, screenTolerance, pointerStateOf, applyOpsTo, reduceBehaviorEnd, runBehaviorCancel, runBehaviorSettled, runBehaviorStart, targetsOf, selectionFromHits, finiteThroughout } from '@weasel-js/core';
import { defineAction, resolveParams, setScratch } from '@weasel-js/routing';
import type { InvocationCtx, OngoingHandle, OngoingOverlay, Point2 } from '@weasel-js/routing';
import type { LassoSelectDep, ViewApi, LassoHitMode, LassoSelectAdapter, GestureContext, LassoSelectBehavior, LassoSelectPose } from '@weasel-js/core/engine';
import type { Op } from '@weasel-js/core';
import { cancelQuietly } from '../../cancelQuietly';
import { LASSO_VERTICES, isTinyLasso, polygonAabb } from './behaviors/selectFromLasso';
import type {} from '@weasel-js/core';

/** The dep's polygon test, or its rect test over the polygon's AABB when it
 *  has none, each hit taken at the depth a click selects. What both the
 *  default commit and a behavior's adapter ask. */
function hitTestPolygon(
  dep: LassoSelectDep,
  vertices: ReadonlyArray<Point2>,
  mode: LassoHitMode,
  view: ViewApi | undefined,
): string[] {
  if (dep.hitTestLasso) return targetsOf(dep.hitTestLasso(vertices, mode, view), dep.targetOf);
  const aabb = polygonAabb(vertices);
  return aabb ? targetsOf(dep.hitTestArea(aabb, view), dep.targetOf) : [];
}

/** The adapter a behavior sees: selection and hit-testing from the dep,
 *  scoped to the view the lasso started in. */
function behaviorAdapter(dep: LassoSelectDep, view: ViewApi | undefined): LassoSelectAdapter {
  const adapter: LassoSelectAdapter = {
    getSelection: () => dep.getSelection(),
    setSelection: (ids) => dep.setSelection(ids),
    hitTestArea: (rect) => targetsOf(dep.hitTestArea(rect, view), dep.targetOf),
    hitTestLasso: (polygon, mode) => hitTestPolygon(dep, polygon, mode, view),
    applyOps: (ops: Op[]) => applyOpsTo(adapter, ops),
  };
  return adapter;
}

const DEFAULT_MIN_VERTEX_SPACING = 2; // screen px

interface LassoScratch {
  dep: LassoSelectDep;
  mode: LassoHitMode;
  minVertexSpacing: number;
  /** The view the lasso started in: what it does not paint is not taken. */
  view: ViewApi | undefined;
  vertices: Point2[];
  shiftHeld: boolean;
  /** Current pointer position — paint the live "close-line" from the last
   *  vertex back to the start while the gesture is open. Tracked separately
   *  from `vertices` because we throttle vertex insertion. */
  currentX: number;
  currentY: number;
  /** Cleared by `onEnd` so post-commit `overlay()` returns null. */
  open: boolean;
  behaviors: LassoSelectBehavior[];
  /** Built only when there are behaviors to hand it to. */
  gesture: GestureContext<LassoSelectPose> | null;
}

/**
 * Static descriptor for the `lassoSelect` Action.
 */
export const lassoSelectAction = defineAction({
  id: 'lassoSelect',
  label: 'Lasso Select',
  eligible: { capability: 'node.select' },
  requires: ['lassoSelect', 'view', 'kitSettings'],
  invoker: {
    timing: 'ongoing',
    start(ctx, opts): OngoingHandle {
      const dep = ctx.deps.lassoSelect;
      // A press that is no finite number lands nowhere, as a move that is not does below.
      if (!dep || !finiteThroughout(ctx.world)) return {};

      const params = resolveParams(opts?.params);
      const view = ctx.deps.view;
      const vertices: Point2[] = [{ x: ctx.world.x, y: ctx.world.y }];
      const behaviors = (opts?.behaviors ?? []) as LassoSelectBehavior[];
      let gesture: GestureContext<LassoSelectPose> | null = null;
      const readers = gestureReaders(ctx.deps);
      const { view: readView, plane: readPlane } = readers;
      if (behaviors.length > 0) {
        const pose: LassoSelectPose = {
          worldX: ctx.world.x, worldY: ctx.world.y, shiftHeld: ctx.modifiers.shift,
        };
        gesture = {
          draggedIds: ['gesture'],
          origin: new Map([['gesture', pose]]),
          current: new Map([['gesture', { ...pose }]]),
          snap: null,
          modifiers: { ...ctx.modifiers },
          pointer: pointerStateOf(ctx.world, ctx),
          view: readView(),
          plane: readPlane(),
          kitSettings: readers.kitSettings,
          adapter: behaviorAdapter(dep, view) as unknown as GestureContext<LassoSelectPose>['adapter'],
          scratch: {},
        };
        // The live array, so a behavior reads every vertex added since.
        setScratch(gesture.scratch, LASSO_VERTICES, vertices);
        runBehaviorStart(behaviors, gesture);
      }
      const scratch: LassoScratch = {
        dep,
        mode: params?.mode ?? 'intersect',
        minVertexSpacing: params?.minVertexSpacing ?? DEFAULT_MIN_VERTEX_SPACING,
        view,
        vertices,
        shiftHeld: ctx.modifiers.shift,
        currentX: ctx.world.x,
        currentY: ctx.world.y,
        open: true,
        behaviors,
        gesture,
      };

      const sample = (moveCtx: InvocationCtx): void => {
        if (!finiteThroughout(moveCtx.world)) return;
        const { x, y } = moveCtx.world;
        scratch.currentX = x;
        scratch.currentY = y;
        const last = scratch.vertices[scratch.vertices.length - 1];
        const dx = x - last.x;
        const dy = y - last.y;
        const t = screenTolerance(scratch.minVertexSpacing, { view: readView(), plane: readPlane() });
        if (t.x === 0 || t.y === 0 || (dx / t.x) ** 2 + (dy / t.y) ** 2 >= 1) {
          scratch.vertices.push({ x, y });
        }
        const g = scratch.gesture;
        if (g) {
          g.modifiers = { ...moveCtx.modifiers };
          g.pointer = pointerStateOf(moveCtx.world, moveCtx);
          g.view = readView();
          g.plane = readPlane();
          g.current.set('gesture', { worldX: x, worldY: y, shiftHeld: scratch.shiftHeld });
          const proposed = { vertices: scratch.vertices, shiftHeld: scratch.shiftHeld };
          for (const b of scratch.behaviors) b.onMove?.(g, proposed);
        }
      };

      return {
        kind: 'lasso',
        autoPan: true,
        onMove: sample,
        overlay(): OngoingOverlay | null {
          if (!scratch.open) return null;
          return {
            kind: 'lasso',
            vertices: scratch.vertices,
            current: { x: scratch.currentX, y: scratch.currentY },
            shiftHeld: scratch.shiftHeld,
          };
        },
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          let committed = false;
          // Whether the behaviors were told the gesture ended, by onEnd or onCancel.
          let told = false;
          try {
            // A release past the last move is a sample of its own, so the lasso closes where it let go.
            const moved = endCtx.world.x !== scratch.currentX || endCtx.world.y !== scratch.currentY;
            if (reason === 'commit' && endCtx.drag && moved) sample(endCtx);
            told = true;
            committed = endLasso(scratch, reason);
          } catch (err) {
            // A release whose last sample threw cancels the behaviors, so what they started ends with the gesture.
            if (!told && scratch.gesture) cancelQuietly(scratch.behaviors, scratch.gesture);
            throw err;
          } finally {
            scratch.open = false;
            if (scratch.gesture) runBehaviorSettled(scratch.behaviors, scratch.gesture, committed);
          }
        },
      };
    },
  },
  enabled: () => true,
});

/** Add the pointer's last position to a real lasso's vertices, so the commit hit-tests the outline the
 *  overlay drew; a move inside the spacing adds no vertex. A click's lone vertex is left alone. */
function closeAtPointer(scratch: LassoScratch): void {
  const { vertices, currentX: x, currentY: y } = scratch;
  const last = vertices[vertices.length - 1];
  if (vertices.length > 1 && (last.x !== x || last.y !== y)) vertices.push({ x, y });
}

/** Close the lasso. Returns whether it committed: a behavior's ops were
 *  applied, or the lasso set the selection. */
function endLasso(scratch: LassoScratch, reason: 'commit' | 'cancel'): boolean {
  scratch.open = false;
  if (reason === 'cancel') {
    if (scratch.gesture) runBehaviorCancel(scratch.behaviors, scratch.gesture);
    return false;
  }

  const { dep: d, mode, view, vertices, shiftHeld, gesture: g } = scratch;
  closeAtPointer(scratch);

  if (g) {
    const r = reduceBehaviorEnd(scratch.behaviors, g);
    if (r !== undefined) {
      if (r !== null) (g.adapter as unknown as LassoSelectAdapter).applyOps!(r);
      return r !== null;
    }
  }

  if (isTinyLasso(vertices)) {
    if (!shiftHeld) d.setSelection([]);
    return !shiftHeld;
  }

  const hits = hitTestPolygon(d, vertices, mode, view);

  d.setSelection(selectionFromHits(d.getSelection(), hits, shiftHeld));
  return true;
}
