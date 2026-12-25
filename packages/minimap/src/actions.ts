/**
 * The minimap's input: press to recenter the main camera on a world point,
 * drag to keep it there, wheel or pinch to zoom it. Every action moves
 * `rootView`, the main camera; `view` is the minimap's own camera, which only
 * the touch pinch reads, to find the world point between its fingers.
 */
import { defineAction, resolveParams, type Action, type InvocationCtx, type OngoingHandle, type Tool } from '@weasel-js/routing';
import {
  isViewMarkerHit, viewScreenToWorld, viewWorldToScreen, wheelZoomFactor, zoomAt, type TargetPredicate, type View, type ViewApi, type ZoomClampOptions,
} from '@weasel-js/core';
import type { MinimapTouchZoomParams } from './actionParamSchema';

/** Action id for `createMinimapCenterAction`. */
export const MINIMAP_CENTER_ACTION_ID = 'minimap.center';
/** Action id for `createMinimapPanAction`. */
export const MINIMAP_PAN_ACTION_ID = 'minimap.pan';
/** Action id for `createMinimapZoomAction`. */
export const MINIMAP_ZOOM_ACTION_ID = 'minimap.zoom';
/** Action id for `createMinimapTouchZoomAction`. */
export const MINIMAP_TOUCH_ZOOM_ACTION_ID = 'minimap.touchZoom';

/** The main view's zoom limits, as an action takes them: fixed, read on each sample, or the kit defaults. */
export type MinimapZoomClamp = ZoomClampOptions | (() => ZoomClampOptions | undefined);

const clampOf = (clamp: MinimapZoomClamp | undefined): ZoomClampOptions | undefined =>
  (typeof clamp === 'function' ? clamp() : clamp);

/** `v` zoomed by `factor` about world point `at`, which keeps its place on screen. */
function zoomedAbout(v: View, at: { x: number; y: number }, factor: number, clamp: MinimapZoomClamp | undefined): View {
  return zoomAt(v, viewWorldToScreen(v, at), factor, clampOf(clamp));
}

/** A main camera's touch pinches: whether one is steering it now, and how many have begun on it. The finger that
 *  opened a pan keeps it through a pinch, and the count is how the pan learns one moved the camera, even one in
 *  which its own finger never moved, and after it has ended. */
interface PinchRecord { active: boolean; count: number }
const pinches = new WeakMap<ViewApi, PinchRecord>();

function pinchesOf(root: ViewApi): PinchRecord {
  let record = pinches.get(root);
  if (!record) pinches.set(root, record = { active: false, count: 0 });
  return record;
}

/** Move `root` so world point (`x`, `y`) sits at the center of its host,
 *  keeping its scale. A no-op while the host is unmeasured. */
export function centerRootOn(root: ViewApi, x: number, y: number): void {
  const size = root.hostSize?.();
  if (!size) return;
  const v = root.get();
  root.set({
    x: x - size.width / (2 * v.scale.x),
    y: y - size.height / (2 * v.scale.y),
    scale: v.scale,
  });
}

function rootOf(deps: InvocationCtx['deps']): ViewApi | undefined {
  return deps.rootView;
}

/** The main camera, caught for a minimap input: a coast left by the last fling stops, as a viewport action's press
 *  stops it, so it does not write over what this input sets. */
function takeRoot(deps: InvocationCtx['deps']): ViewApi | undefined {
  const root = rootOf(deps);
  root?.stopDecay?.();
  return root;
}

/** Recenter the main camera on the pressed world point. */
export function createMinimapCenterAction(): Action {
  return defineAction({
    id: MINIMAP_CENTER_ACTION_ID,
    label: 'Minimap — center the view here',
    requires: ['rootView'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        const world = params?.world;
        if (!world) return;
        const root = takeRoot(deps);
        if (!root) return;
        centerRootOn(root, world.x, world.y);
      },
    },
  });
}

/** Keep the main camera centered on the pointer's world point while dragging.
 *  Pair it with `minimap.center` on `pointerDown`, which handles the press.
 *  A recenter lands the moment it is computed; a release recenters on its own
 *  point, and a cancel leaves the view where the last move put it. */
export function createMinimapPanAction(): Action {
  return {
    id: MINIMAP_PAN_ACTION_ID,
    label: 'Minimap — pan the view',
    requires: ['rootView'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx): OngoingHandle {
        const root = takeRoot(ctx.deps);
        if (!root) return {};
        // Where the main camera's center sits from the pointer. Zero from the press, which centered
        // (`minimap.center`); a pinch the pan sat out moves the center, so the pan resumes from where it left it.
        let offset = { x: 0, y: 0 };
        let last = ctx.drag?.current ?? ctx.world;
        const record = pinchesOf(root);
        // The pinches this pan has accounted for.
        let seen = record.count;
        const follow = (m: InvocationCtx): void => {
          const p = m.drag?.current ?? m.world;
          if (record.active) {
            last = p;
            return;
          }
          if (record.count !== seen) {
            // `last` is still under the finger: it is where the finger was when the pinch took the camera.
            const c = centerOf(root);
            if (c) offset = { x: c.x - last.x, y: c.y - last.y };
            seen = record.count;
          }
          last = p;
          centerRootOn(root, p.x + offset.x, p.y + offset.y);
        };
        return {
          onMove: follow,
          // A release can land past the last move delivered.
          onEnd: (e, reason) => {
            if (reason === 'commit') follow(e);
          },
        };
      },
    },
  };
}

/** The world point at the center of `root`'s host, or `null` while it is unmeasured. */
function centerOf(root: ViewApi): { x: number; y: number } | null {
  const size = root.hostSize?.();
  if (!size) return null;
  const v = root.get();
  return { x: v.x + size.width / (2 * v.scale.x), y: v.y + size.height / (2 * v.scale.y) };
}

/** Zoom the main camera by one wheel or pinch sample about the world point
 *  under the cursor, which keeps its place in the main view. `clamp` is the
 *  main view's zoom limits, or a getter read on each sample; omitted, the kit
 *  defaults `viewport.zoom` also uses. A binding's `clamp` param, as
 *  `minimapBindings` gives each minimap's, takes its place. */
export function createMinimapZoomAction(clamp?: MinimapZoomClamp): Action {
  return defineAction({
    id: MINIMAP_ZOOM_ACTION_ID,
    label: 'Minimap — zoom the view',
    requires: ['rootView'],
    invoker: {
      timing: 'immediate',
      run: (deps, params) => {
        if (!params?.world) return;
        // An extreme wheel delta still zooms, to the clamp; a pinch scale that is not a positive step does nothing.
        const pinch = params.scale !== undefined;
        if (pinch ? !(params.scale! > 0 && Number.isFinite(params.scale) && params.scale !== 1) : !params.deltaY) return;
        const factor = pinch ? params.scale! : wheelZoomFactor(params.deltaY!);
        const root = takeRoot(deps);
        if (!root) return;
        root.set(zoomedAbout(root.get(), params.world, factor, params.clamp ?? clamp));
      },
    },
  });
}

/** Zoom the main camera with a two-finger touch pinch, by the ratio of the fingers' spread, about the world point
 *  between them, read through the minimap's own camera (`view`). That point keeps its place in the main view as
 *  the fingers move, so the main view follows them as a one-finger pan does. `clamp` is as `createMinimapZoomAction`'s,
 *  and so is a binding's `clamp` param taking its place. */
export function createMinimapTouchZoomAction(clamp?: MinimapZoomClamp): Action {
  return {
    id: MINIMAP_TOUCH_ZOOM_ACTION_ID,
    label: 'Minimap — pinch to zoom the view',
    requires: ['rootView', 'view'],
    invoker: {
      timing: 'ongoing',
      start(ctx: InvocationCtx, opts): OngoingHandle {
        const camera = ctx.deps.view;
        const mt = ctx.multiTouch;
        if (!camera || !mt) return {};
        const root = takeRoot(ctx.deps);
        if (!root) return {};
        // The dispatcher hands the binding's options to `start` alone.
        const limits = resolveParams(opts?.params as MinimapTouchZoomParams | (() => MinimapTouchZoomParams) | undefined)?.clamp ?? clamp;
        let spread = mt.spread;
        let at = viewScreenToWorld(camera.get(), mt.centroid);
        const record = pinchesOf(root);
        record.active = true;
        record.count++;
        return {
          kind: 'pinch',
          onMove(m) {
            const p = m.multiTouch?.pinch;
            if (!p || !(p.currentSpread > 0)) return;
            const next = viewScreenToWorld(camera.get(), p.centroid);
            // Fingers that landed on one point have no spread to scale from: the first one past zero is the base.
            if (!(spread > 0)) {
              spread = p.currentSpread;
              at = next;
              return;
            }
            const factor = p.currentSpread / spread;
            spread = p.currentSpread;
            const zoomed = zoomedAbout(root.get(), at, factor, limits);
            root.set({ scale: zoomed.scale, x: zoomed.x + next.x - at.x, y: zoomed.y + next.y - at.y });
            at = next;
          },
          onEnd: () => { record.active = false; },
        };
      },
    },
  };
}

/** Anywhere but a view marker, whose press is its own drag's. It stays barred by an exclusive claim, as a binding
 *  with no target is. */
const OFF_MARKERS: TargetPredicate = Object.assign((hit: unknown) => !isViewMarkerHit(hit), { readsAffordance: false });

/** The minimap's bindings, each id prefixed with `id`: press to center, drag to pan, either off any view marker, and with `zoom` the wheel, a
 *  trackpad pinch (as `viewport.zoom` takes them) and a two-finger touch pinch (as `viewport.touchZoom` does) to
 *  zoom. `views` scopes them to the minimap's view on a surface that routes several. `clamp` is this minimap's zoom
 *  limits, carried on its zoom bindings as a param, so two minimaps sharing the zoom actions keep their own. */
export function minimapBindings(id: string, zoom: boolean, views?: readonly string[], clamp?: ZoomClampOptions): Tool['bindings'] {
  const scope = views ? { views: [...views] } : {};
  const zoomScope = clamp ? { ...scope, params: { clamp } } : scope;
  return [
    { spec: { kind: 'pointerDown', target: { kindOf: OFF_MARKERS } }, actionId: MINIMAP_CENTER_ACTION_ID, opts: { id: `${id}.pointerDown`, ...scope } },
    { spec: { kind: 'drag', target: { kindOf: OFF_MARKERS } }, actionId: MINIMAP_PAN_ACTION_ID, opts: { id: `${id}.drag`, ...scope } },
    // A trackpad pinch arrives as ctrl+wheel, which a bare-wheel spec rejects, and in Safari as WebKit's pinch.
    ...(zoom ? [
      { spec: { kind: 'wheel' as const }, actionId: MINIMAP_ZOOM_ACTION_ID, opts: { id: `${id}.wheel`, ...zoomScope } },
      { spec: { kind: 'wheel' as const, mods: { ctrl: true } }, actionId: MINIMAP_ZOOM_ACTION_ID, opts: { id: `${id}.trackpad`, ...zoomScope } },
      { spec: { kind: 'pinch' as const }, actionId: MINIMAP_ZOOM_ACTION_ID, opts: { id: `${id}.pinch`, ...zoomScope } },
      { spec: { kind: 'multiTouch' as const, fingers: 2 }, actionId: MINIMAP_TOUCH_ZOOM_ACTION_ID, opts: { id: `${id}.multiTouch`, ...zoomScope } },
    ] : []),
  ];
}
