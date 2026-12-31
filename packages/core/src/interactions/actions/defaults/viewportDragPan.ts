import { defineAction, resolveParams, type InvocationCtx, type OngoingHandle } from '@weasel-js/routing';
import type { View } from 'core/viewport/view';
import type { ViewApi } from '../depTypes/depSchema';
import type { InertiaOptions } from 'core/viewport/useDecayLoop';
import { checkInertia } from 'core/viewport/checkInertia';
import { createVelocityTracker, type VelocityTracker } from 'core/viewport/createVelocityTracker';
import type {} from '../params/actionParamSchema';
import { VIEWPORT_GROUP } from '../params/actionGroups';

interface DragPanScratch {
  startView: View;
  /** The view the pan is measured from, and the cumulative screen delta it
   *  was taken at. The press, until something else moves the camera. */
  base: View;
  baseScreen: { x: number; y: number };
  /** The view as this pan last left it. */
  seen: View;
  view: ViewApi;
  axis: 'both' | 'x' | 'y';
  inertia: InertiaOptions | undefined;
  tracker: VelocityTracker | undefined;
  lastScreen: { x: number; y: number };
}

/**
 * Rebuild the client-pixel drag delta from the world one, for an event source
 * that supplied no `clientX`/`clientY`.
 *
 * A world delta is self-referential mid-pan — its two ends were measured under
 * different views — so it cannot simply be scaled. Undoing each end against the
 * view that produced it, its offset and its scale, recovers the client delta
 * exactly, since `world = (client - origin) / scale + view` and the canvas
 * origin does not move during a pan.
 */
function screenDeltaFromWorld(
  drag: NonNullable<InvocationCtx['drag']>,
  scratch: DragPanScratch,
): { x: number; y: number } {
  const v0 = scratch.startView;
  const now = scratch.view.get();
  return {
    x: (drag.current.x - now.x) * now.scale.x - (drag.start.x - v0.x) * v0.scale.x,
    y: (drag.current.y - now.y) * now.scale.y - (drag.start.y - v0.y) * v0.scale.y,
  };
}

function sameCamera(a: View, b: View): boolean {
  return a === b
    || (a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y);
}

/** Binding params `viewport.dragPan` understands, read at `start`. A bare
 *  binding pans both axes with no coasting. `inertia` coasts the view after
 *  release through the optional `view.decay` dep; with none wired the pan
 *  simply lands. `true` coasts with the kit defaults. */
export interface DragPanParams {
  axis?: 'both' | 'x' | 'y';
  inertia?: boolean | InertiaOptions;
}

/**
 * Translates the viewport by the screen-space drag delta so the canvas content
 * follows the pointer. Produces no scene ops — view changes are not undoable.
 * It has no binding of its own: the hand tool binds a drag to it, and a canvas
 * that pans on any unclaimed drag adds `createDragPanContribution`. The `view` preset
 * binds a middle-button drag to it with `createMiddleDragPanContribution`.
 */
// No `eligible` field → viewport pan is always eligible across all modes.
export const viewportDragPanAction = defineAction({
  id: 'viewport.dragPan',
  label: 'Drag to pan viewport',
  group: VIEWPORT_GROUP,
  cursor: 'grab',
  activeCursor: 'grabbing',
  requires: ['view', 'debug'],
  invoker: {
    timing: 'ongoing',
    start(ctx, opts): OngoingHandle {
      const view = ctx.deps.view;
      if (!view) return {};
      // A press catches the view: the last fling's coast would otherwise fight this pan.
      view.stopDecay?.();

      const startView = view.get();
      // The dispatcher hands the binding's unresolved `opts` here and nowhere
      // else, and pumps `onMove` / `onEnd` with an empty deps bag. Everything
      // the gesture needs has to be captured now.
      const params = resolveParams(opts?.params) ?? {};
      const inertia = params.inertia === true ? {} : params.inertia || undefined;
      if (inertia) checkInertia('viewport.dragPan inertia', inertia);
      const scratch: DragPanScratch = {
        startView,
        base: startView,
        baseScreen: { x: 0, y: 0 },
        seen: startView,
        view,
        axis: params.axis ?? 'both',
        inertia,
        // Only track when a coast could actually happen, so the common
        // no-inertia drag does no per-move work.
        tracker: inertia && view.decay ? createVelocityTracker() : undefined,
        lastScreen: { x: 0, y: 0 },
      };
      const debug = ctx.deps.debug;
      const grab = ctx.drag?.start;

      /** The cumulative screen delta `drag` carries, after the axis lock. */
      const lockedScreen = (drag: NonNullable<InvocationCtx['drag']>): { x: number; y: number } => {
        // Use `screenDelta` (client/CSS pixels), NOT `delta` (world). Pan
        // mutates the view itself, so world deltas are self-referential and
        // halve the apparent movement on every pointermove after the first.
        const screen = drag.screenDelta ?? screenDeltaFromWorld(drag, scratch);
        // An axis lock drops the other component of the *cumulative* delta,
        // so the locked axis never moves however the pointer wanders.
        return { x: scratch.axis === 'y' ? 0 : screen.x, y: scratch.axis === 'x' ? 0 : screen.y };
      };
      /** Pan to the cumulative screen delta `(screenDx, screenDy)`. */
      const panTo = ({ x: screenDx, y: screenDy }: { x: number; y: number }): void => {
        scratch.tracker?.record(
          screenDx - scratch.lastScreen.x,
          screenDy - scratch.lastScreen.y,
          performance.now(),
        );
        // A zoom or pan from elsewhere while the drag is held (a wheel, a
        // key) is kept: the pan carries on from where it left the camera.
        const now = scratch.view.get();
        if (!sameCamera(now, scratch.seen)) {
          scratch.base = now;
          scratch.baseScreen = scratch.lastScreen;
        }
        scratch.lastScreen = { x: screenDx, y: screenDy };
        const sv = scratch.base;
        const next = {
          ...sv,
          x: sv.x - (screenDx - scratch.baseScreen.x) / sv.scale.x,
          y: sv.y - (screenDy - scratch.baseScreen.y) / sv.scale.y,
        };
        debug?.recordViewport('pan', sv, next, grab && { x: grab.x, y: grab.y }, scratch);
        scratch.view.set(next);
        scratch.seen = scratch.view.get();
      };

      return {
        kind: 'pan',
        onMove(moveCtx: InvocationCtx): void {
          if (!moveCtx.drag) return;
          panTo(lockedScreen(moveCtx.drag));
        },
        onEnd(endCtx: InvocationCtx, reason: 'commit' | 'cancel'): void {
          if (reason === 'cancel') return;
          // A release can land past the last move delivered. One back where the last move left the pointer applies
          // nothing: it would add a still velocity sample and undo a camera moved elsewhere since. A programmatic
          // end carries no drag.
          if (endCtx.drag) {
            const released = lockedScreen(endCtx.drag);
            if (released.x !== scratch.lastScreen.x || released.y !== scratch.lastScreen.y) panTo(released);
          }
          // No scene ops to commit; the pan itself is already live. What is
          // left is the coast, and only for a drag that actually ended.
          const { tracker, inertia, view: v } = scratch;
          if (!tracker || !inertia || !v.decay) return;
          const { vx, vy } = tracker.getVelocity(performance.now());
          const scale = v.get().scale;
          v.decay({
            // Screen px/ms → world units/ms, matching the onMove conversion.
            velocity: { vx: -vx / scale.x, vy: -vy / scale.y },
            friction: inertia.friction,
            minSpeed: inertia.minSpeed,
            speedScale: scale,
            boundary: inertia.boundary,
            viewBounds: inertia.bounds,
            position: () => v.get(),
            onTick: (dx, dy) => {
              const cur = v.get();
              v.set({ ...cur, x: cur.x + dx, y: cur.y + dy });
            },
          });
        },
      };
    },
  },
  enabled: () => true,
});
