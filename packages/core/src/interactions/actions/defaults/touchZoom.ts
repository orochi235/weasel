import type { Action } from '@weasel-js/routing';
import type { InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import type { ViewApi } from '../depTypes/depSchema';
import { axisZoomFactor, holdViewToAxis, widenZoomClamp, zoomAt, type ZoomAxis } from 'core/viewport/zoomAt';
import { viewToTransform } from 'core/viewport/view';
import { screenToWorld } from 'core/viewport/viewTransform';
import { DEFAULT_MIN_ZOOM, DEFAULT_MAX_ZOOM } from 'core/viewport/zoomBounds';
import { VIEWPORT_GROUP } from '../params/actionGroups';

interface PinchScratch {
  view: ViewApi;
  /** The last positive spread, or 0 before there is one. */
  startSpread: number;
  centroid: { x: number; y: number };
}

/**
 * Tuning for {@link createTouchZoomAction}.
 */
export interface TouchZoomOptions {
  /** Lower clamp on the resulting view scale, forwarded to `zoomAt`. Default 0.1. A view a fit left below it is not
   *  brought up by a zoom out: the zoom holds its scale, and a zoom in rises from there. */
  min?: number;
  /** Upper clamp on the resulting view scale, forwarded to `zoomAt`. Default 8. Likewise, a view above it is not
   *  brought down by a zoom in. */
  max?: number;
  /** Hold the zoom to one axis. Default `'both'`. The two fingers still pan
   *  on both. */
  axis?: ZoomAxis;
}

/**
 * Build a `viewport.touchZoom` Action descriptor with a configurable scale
 * clamp. The same two-finger gesture zooms and pans, applied each frame.
 */
// No `eligible` field → pinch zoom is always eligible across all modes.
export function createTouchZoomAction(
  opts: TouchZoomOptions = {},
): Action & { requires: string[] } {
  const clamp = { min: opts.min ?? DEFAULT_MIN_ZOOM, max: opts.max ?? DEFAULT_MAX_ZOOM };
  const axis = opts.axis ?? 'both';
  return {
    id: 'viewport.touchZoom',
    label: 'Touch Zoom',
    group: VIEWPORT_GROUP,
    defaultBinding: [{ spec: { kind: 'multiTouch', fingers: 2 }, opts: { id: 'viewport.touchZoom.multiTouch' } }],
    requires: ['view', 'debug'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx, _opts): OngoingHandle {
        const view = ctx.deps.view;
        if (!view) return {};

        const multiTouch = ctx.multiTouch;
        if (!multiTouch) return {};
        // Two fingers catch the view, as a drag-pan press does.
        view.stopDecay?.();

        // Fingers that landed on one point have no spread to scale from: the first one past zero is the base.
        const startSpread = multiTouch.spread > 0 ? multiTouch.spread : 0;

        const scratch: PinchScratch = { view, startSpread, centroid: multiTouch.centroid };
        const debug = ctx.deps.debug;
        const startView = view.get();
        const [ax, ay] = screenToWorld(multiTouch.centroid.x, multiTouch.centroid.y, viewToTransform(startView));

        return {
          kind: 'pinch',
          onMove(moveCtx: InvocationCtx): void {
            const mt = moveCtx.multiTouch;
            if (!mt?.pinch) return;
            const { currentSpread, centroid } = mt.pinch;
            // A spread of zero zooms nothing and keeps the last positive one as the base; the centroid still pans.
            // The first positive spread after none is the base, zooming by 1.
            const factor = currentSpread > 0 && scratch.startSpread > 0 ? currentSpread / scratch.startSpread : 1;
            // Rebase each frame so the factor is incremental.
            if (currentSpread > 0) scratch.startSpread = currentSpread;
            const prev = scratch.centroid;
            scratch.centroid = centroid;
            const current = scratch.view.get();
            // Anchor the zoom on where the fingers *were*, then translate by how
            // far they travelled — together those pin the world point under the
            // centroid as it moves. Anchoring on the new centroid instead drops
            // the translation half, so a two-finger drag zooms without panning.
            // The held axis keeps its scale even outside the clamp; the fingers still pan it. A scale a fit left past
            // a limit is a limit of its own, so a pinch never zooms against its direction.
            const limits = widenZoomClamp(clamp, current);
            const zoomed = holdViewToAxis(zoomAt(current, prev, axisZoomFactor(factor, axis), limits), current, axis);
            const next = {
              scale: zoomed.scale,
              x: zoomed.x - (centroid.x - prev.x) / zoomed.scale.x,
              y: zoomed.y - (centroid.y - prev.y) / zoomed.scale.y,
            };
            debug?.recordViewport('zoom', startView, next, { x: ax, y: ay }, scratch);
            scratch.view.set(next);
          },
        };
      },
    },
    enabled: () => true,
  };
}

/**
 * Default `viewport.touchZoom` descriptor: two-finger pinch with the kit's
 * default 0.1–8 scale clamp. Equivalent to `createTouchZoomAction()`.
 */
export const touchZoomAction: Action & { requires: string[] } = createTouchZoomAction();
