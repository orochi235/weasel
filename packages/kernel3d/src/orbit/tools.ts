/**
 * Camera tools and their actions.
 *
 * Shape tools transfer from the kit untouched — a 3D host mounts core's own
 * `useSelectTool` and a rectangle-style insert binding and neither notices the
 * dimension. Only the viewport tools are written here, which is the one
 * exception the kernel doc predicted: `useHandTool` routes to
 * `viewport.dragPan`, and that wants the 2D `view`.
 */

import { useMemo } from 'react';
import { defineAction, defineTool, type Action, type InvocationCtx, type Tool } from '@weasel-js/routing';
import type { DollyParams } from '../world/actionParamSchema';
import { DOLLY_PINCH, DOLLY_TRACKPAD_PINCH, DOLLY_WHEEL, HOME_DOUBLE_CLICK, PINCH_DOLLY_TOUCH } from './cameraBindings';
import { dollyToward, orbitBy, panBy, sameCamera, type Camera3d } from './camera';
import type { Camera3dDep } from './cameraDep';
import { icon } from '../icons.gen';
import * as groups from '@weasel-js/core/groups';

/** Radians per CSS pixel of drag. A full pane width is a bit over half a turn. */
export const ORBIT_RATE = 0.006;
/** Dolly exponent per unit of wheel `deltaY`. */
export const DOLLY_RATE = 0.0015;

/**
 * The drag's cumulative client-pixel delta.
 *
 * The fallback is only sound because a 3D host's `clientToWorld` is identity
 * (see `overlays.ts`), so the world delta already is the client one. Don't copy
 * this to a host with a 2D view — there the two spaces differ by the zoom.
 */
function screenDelta(move: InvocationCtx): { x: number; y: number } | undefined {
  return move.drag?.screenDelta ?? move.drag?.delta;
}

/**
 * Writes `step` of the camera a gesture began on to `dep`, the gesture's input
 * `at` read relative to `zero`. Stepping from that one camera keeps every move
 * exact; when another writer replaces the dep's camera mid-gesture (a wheel
 * dolly during an orbit, a home), the gesture rebases onto that camera from
 * the input it had reached, rather than undoing the write on its next move.
 * A dep still answering with the camera from before this gesture's last write,
 * as a host whose state lands on its next render does, or with a camera this
 * gesture wrote that it has not shown yet, was not replaced; one that showed
 * the latest write at once was, whatever other camera it answers with, an
 * earlier one of this gesture's own included. Cameras are told apart by value.
 */
function cameraStepper<P>(
  dep: Camera3dDep | undefined,
  zero: P,
  relative: (at: P, from: P) => P,
  step: (origin: Camera3d, input: P, dep: Camera3dDep) => Camera3d,
): (at: P) => void {
  let origin = dep?.get();
  let from = zero;
  let reached = zero;
  // This gesture's writes from the last one the dep showed on, oldest first: a host landing them late shows them in turn.
  let written: Camera3d[] = [];
  let prior = origin;
  // A host that answered with this gesture's write at once has nothing still to land, so anything else it answers
  // with is another writer's, even the camera it answered with before.
  let caughtUp = false;
  return (at) => {
    if (!dep || !origin) return;
    const now = dep.get();
    const shown = written.findIndex((c) => sameCamera(c, now));
    if (shown >= 0) {
      if (shown > 0) written.splice(0, shown);
    } else if (caughtUp || !prior || !sameCamera(now, prior)) {
      origin = now;
      from = reached;
      written = [];
    }
    prior = now;
    const next = step(origin, relative(at, from), dep);
    reached = at;
    const last = written.at(-1) ?? now;
    if (sameCamera(last, next)) return;
    written.push(next);
    dep.set(next);
    // A write equal to what the dep showed already says nothing of when its writes land.
    if (!sameCamera(next, now)) caughtUp = sameCamera(dep.get(), next);
    if (caughtUp) written = [next];
  };
}

/** An ongoing drag replacing the `camera3d` dep with `step` of the camera as
 *  it was when the drag began. `drag.delta` runs from the drag origin, not the
 *  previous move, so every move composes against that one camera. */
function dragCamera(
  ctx: InvocationCtx,
  kind: string,
  step: (origin: Camera3d, delta: { x: number; y: number }, dep: Camera3dDep) => Camera3d,
) {
  if (!ctx.deps.camera3d) return {};
  const apply = cameraStepper(ctx.deps.camera3d, { x: 0, y: 0 }, (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), step);
  let last: { x: number; y: number } | undefined;
  return {
    kind,
    onMove(move: InvocationCtx) {
      const delta = screenDelta(move);
      if (!delta) return;
      last = delta;
      apply(delta);
    },
    // A release can carry movement no move event delivered.
    onEnd(end: InvocationCtx, reason: 'commit' | 'cancel') {
      const delta = screenDelta(end);
      if (reason === 'commit' && delta && !(last && delta.x === last.x && delta.y === last.y)) apply(delta);
    },
  };
}

/** `camera.orbit`: an ongoing drag that turns the `camera3d` dep about its
 *  target. */
export const cameraOrbitAction: Action = {
  id: 'camera.orbit',
  label: 'Orbit',
  icon: icon('orbit'),
  group: groups.viewport,
  cursor: 'grab',
  activeCursor: 'grabbing',
  requires: ['camera3d', 'kitSettings'],
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const rate = ctx.deps.kitSettings?.get('orbit3d.orbitRate') ?? ORBIT_RATE;
      return dragCamera(ctx, 'orbit', (origin, d, dep) =>
        orbitBy(origin, -d.x * rate, d.y * rate, dep.limits?.()));
    },
  },
};

/** `camera.pan`: an ongoing drag that slides the `camera3d` dep's target
 *  across the screen plane, so the point at the target follows the pointer. */
export const cameraPanAction: Action = {
  id: 'camera.pan',
  label: 'Pan',
  group: groups.viewport,
  cursor: 'move',
  requires: ['camera3d'],
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      return dragCamera(ctx, 'pan', (origin, d, dep) =>
        panBy(origin, d.x, d.y, dep.size().height, dep.up?.()));
    },
  },
};

/** Where on the pane a dolly anchors: `at` taken from `origin`, the pane's
 *  top-left in `at`'s space, or the middle of the pane when there is no `at`. */
function paneAnchor(
  at: { x: number; y: number } | undefined,
  origin: { x: number; y: number } | undefined,
  pane: { width: number; height: number },
): { x: number; y: number } {
  if (!at) return { x: pane.width / 2, y: pane.height / 2 };
  const o = origin ?? { x: 0, y: 0 };
  return { x: at.x - o.x, y: at.y - o.y };
}

/** The point a wheel event carries, in the routed view's own space, if it carries one. */
function wheelPoint(params: Readonly<Partial<DollyParams>> | undefined): { x: number; y: number } | undefined {
  const x = params?.clientX;
  const y = params?.clientY;
  return x !== undefined && y !== undefined ? { x, y } : undefined;
}

/** `camera.dolly`: moves the `camera3d` dep in or out about the point under
 *  the pointer, as a 2D camera's wheel zooms about it. A wheel's `deltaY`, and
 *  a trackpad pinch delivered as ctrl+wheel, dolly by `exp(deltaY × rate)` —
 *  one rate for both, as a 2D camera zooms by both. Safari's pinch arrives as
 *  a `scale` and divides the distance by it. Bound to all three by default, in
 *  every tool; a camera rig's options (`createCameraRigActions`) decide its own bindings. */
export const cameraDollyAction: Action = defineAction({
  id: 'camera.dolly',
  label: 'Dolly',
  icon: icon('dollyIn'),
  group: groups.viewport,
  defaultBinding: [DOLLY_WHEEL, DOLLY_TRACKPAD_PINCH, DOLLY_PINCH],
  requires: ['camera3d', 'kitSettings'],
  invoker: {
    timing: 'immediate',
    run(deps, params) {
      const dep = deps.camera3d;
      if (!dep) return 'pass';
      const factor = params?.scale !== undefined
        ? 1 / params.scale
        : Math.exp(
          (params?.deltaY ?? 0)
            * (deps.kitSettings?.get('orbit3d.dollyRate') ?? DOLLY_RATE),
        );
      if (!(factor > 0) || !Number.isFinite(factor) || factor === 1) return 'pass';
      const pane = dep.size();
      dep.set(dollyToward(dep.get(), factor, paneAnchor(wheelPoint(params), dep.origin?.(), pane), pane, dep.limits?.(), dep.up?.()));
      return undefined;
    },
  },
});

/** `camera.pinchDolly`: two fingers spreading dolly the `camera3d` dep in and
 *  closing dolly it out, by the ratio of their spread, about where they began. */
export const cameraPinchDollyAction: Action = {
  id: 'camera.pinchDolly',
  label: 'Pinch Dolly',
  group: groups.viewport,
  defaultBinding: [PINCH_DOLLY_TOUCH],
  requires: ['camera3d'],
  invoker: {
    timing: 'ongoing',
    start(ctx) {
      const dep = ctx.deps.camera3d;
      if (!dep) return {};
      const startSpread = ctx.multiTouch?.spread ?? 0;
      const at = ctx.multiTouch?.centroid;
      const apply = cameraStepper(dep, 1, (a, b) => a / b, (origin, factor, d) => {
        const pane = d.size();
        // The centroid is view-local and reads no `origin`, an open call in docs/unruled.md.
        return dollyToward(origin, factor, paneAnchor(at, undefined, pane), pane, d.limits?.(), d.up?.());
      });
      return {
        kind: 'pinch',
        onMove(move) {
          const spread = move.multiTouch?.pinch?.currentSpread ?? 0;
          if (!(startSpread > 0) || !(spread > 0)) return;
          apply(startSpread / spread);
        },
      };
    },
  },
};

/** `camera.home`: returns the `camera3d` dep to its `home`. Bound to a double
 *  click by default. */
export const cameraHomeAction: Action = {
  id: 'camera.home',
  label: 'Reset Camera',
  icon: icon('home'),
  group: groups.viewport,
  defaultBinding: [HOME_DOUBLE_CLICK],
  requires: ['camera3d'],
  invoker: {
    timing: 'immediate',
    run(deps) {
      const dep = deps.camera3d;
      const home = dep?.home?.();
      if (!dep || !home) return 'pass';
      dep.set(home);
      return undefined;
    },
  },
};

/** A tool that binds a drag to `camera.orbit` and Shift+drag to `camera.pan`, and carries both actions.
 *  The wheel dolly, the pinch and the double-click home are actions of their own, for the canvas to register. */
export function useOrbitTool(): Tool {
  return useMemo(() => defineTool({
    id: 'orbit',
    hookName: 'useOrbitTool',
    cursor: 'grab',
    presentation: { label: 'Orbit', icon: icon('orbit'), group: 'view' },
    actions: [cameraOrbitAction, cameraPanAction],
    bindings: [
      { spec: { kind: 'drag' }, actionId: 'camera.orbit', opts: { id: 'orbit.orbit' } },
      { spec: { kind: 'drag', mods: { shift: true } }, actionId: 'camera.pan', opts: { id: 'orbit.pan' } },
    ],
  }), []);
}
