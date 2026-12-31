/**
 * A labkit camera driven by weasel's dispatcher: drag pans, the wheel zooms
 * about the pointer, a tap reports the world point, and the pointer is
 * published into the store in scope. What `usePanZoom` used to hand-roll.
 */
import {
  type SurfaceContribution,
  screenToWorld,
  usePublishPointer as usePublishPointerOf,
  type ViewApi,
  viewToTransform,
  worldToScreen,
} from '@weasel-js/core';
import type { ActionsRegistry } from '@weasel-js/routing';
import {
  useActionsRegistry,
  useDepSource,
  useGestureDispatcher,
  type PointerWorldPos,
} from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { View } from '@weasel-js/geom';
import { createEmitter } from '@weasel-js/registry';
import {
  type RefObject,
  useContext,
  useId,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
} from 'react';
import type { Point, ViewTransform2D } from '../instrument/types';
import { LabContextMenusContext } from '../lab/labContextMenus';
import { as2DView, normalize2DView } from '../state/view';
import { useCameraWheel } from './CameraWheelContext';
import { useCameraActions, useDeclinedCameraActions } from './cameraActions';
import { useCameraContributions } from './cameraContributions';
import { type CameraGestures, resolveGestures } from './cameraGestures';
import { useCameraPointerDemand } from './cameraPointerDemand';
import { usePublishCamera } from './cameraRegistry';
import { useTouchClaims } from './cameraTouchClaims';
import { clampZoomAbout, frameLocalToWorld, fromCameraView, toCameraView } from './cameraView';
import { clientToHost, hostBox, hostToClient } from './hostBox';
import type { ViewportSize, WorldFrame } from './worldSpec';

/** What the view id a 2D camera publishes its pointer under starts with; each camera adds its own suffix. */
export const STAGE_VIEW_ID = 'stage';

/** A view id of this camera's own, so two cameras under one pointer store tell their pointers apart. */
export function useCameraViewId(): string {
  return `${STAGE_VIEW_ID}:${useId()}`;
}

export {
  CameraContext,
  type CameraContextValue,
  CameraScope,
  type CameraScopeProps,
} from './cameraScope';

/** Options for {@link useCameraView}. */
export interface CameraViewOptions {
  view: ViewTransform2D;
  onViewChange: (v: ViewTransform2D) => void;
  frame: WorldFrame;
  hostRef: RefObject<HTMLElement | null>;
  minZoom?: number;
  maxZoom?: number;
}

/** A camera's zoom limits, after widening to admit its opening zoom. */
export interface ZoomRange {
  min: number;
  max: number;
}

/** A labkit camera — 2D or an orbit — as a weasel `ViewApi` whose scale is its
 *  zoom, and that also says how far it zooms. */
export interface CameraView extends ViewApi {
  zoomRange(): ZoomRange;
  /** The zoom a trial's stored `view` reads as on this camera, or `null` when
   *  the view is not this camera's shape. Read off the view rather than the
   *  camera, so chrome rendering beside the trial never sees it a change late. */
  zoomOf(view: unknown): number | null;
  /** `false` for a camera whose zoom is not a scale of the world, as an orbit's magnification is not, so nothing
   *  measuring world units on screen, a scale bar among them, reads it. Absent reads as `true`. */
  zoomIsWorldScale?: boolean;
  /** Calls `fn` after each commit that changed the view, once `get` returns the new one, or changed what `zoomRange`
   *  answers, so chrome that something else would not re-render on a pan or zoom (an overview's outline, a camera's
   *  zoom readout) or on new limits reads them again. Returns the unsubscribe. A camera that keeps its own view
   *  rather than the trial's calls it after each change to that. Optional for a hand-built camera, whose range then
   *  never moves; `useCameraView`'s always has it. */
  subscribe?(fn: () => void): () => void;
}

const sameView = (a: View, b: View): boolean =>
  a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;

const sameRange = (a: ZoomRange, b: ZoomRange): boolean => a.min === b.min && a.max === b.max;

function isPositiveFinite(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

/**
 * A labkit camera as a stable `ViewApi`. Its zoom range is widened to keep
 * reachable every zoom it was handed from outside — the opening view, a fit
 * placed once the size is known — and never by its own `set`, so a zoom-out
 * cannot shrink the range and strand such a view behind it.
 */
export function useCameraView({
  view,
  onViewChange,
  frame,
  hostRef,
  minZoom = 0.1,
  maxZoom = 32,
}: CameraViewOptions): CameraView {
  // Written by each commit and by `set`, ahead of the render it asks for —
  // two writers, so not `useLatest`.
  const live = useRef({ view: normalize2DView(view), onViewChange, frame });
  // A view `set` wrote is already in `live`; any other was placed from outside.
  const placedRef = useRef<ZoomRange | null>(null);
  const before = placedRef.current;
  const fromOutside =
    isPositiveFinite(view.zoom) && (before === null || view.zoom !== live.current.view.zoom);
  const placed = fromOutside
    ? {
        min: Math.min(before?.min ?? view.zoom, view.zoom),
        max: Math.max(before?.max ?? view.zoom, view.zoom),
      }
    : before;
  useInsertionEffect(() => {
    placedRef.current = placed;
    live.current = { view: normalize2DView(view), onViewChange, frame };
  });
  const bounds = useLatest({
    min: Math.min(minZoom, placed?.min ?? minZoom),
    max: Math.max(maxZoom, placed?.max ?? maxZoom),
  });

  const changes = useMemo(() => createEmitter(), []);
  const camera = useMemo<CameraView>(() => {
    const get = (): View => toCameraView(live.current.view, live.current.frame);
    return {
      get,
      set: (next: View) => {
        const { min, max } = bounds.current;
        const clamped = clampZoomAbout(get(), next, min, max);
        const vt = fromCameraView(clamped, live.current.frame);
        // Written ahead of the render, so a second event inside one commit
        // steps from this one.
        live.current.view = vt;
        live.current.onViewChange(vt);
      },
      hostSize: () => {
        const box = hostBox(hostRef.current);
        return box ? { width: box.width, height: box.height } : null;
      },
      zoomRange: () => ({ ...bounds.current }),
      zoomOf: (v) => as2DView(v)?.zoom ?? null,
      subscribe: changes.subscribe,
    };
  }, [bounds, hostRef, changes]);

  // After the insertion effects above wrote `live` and `bounds`, so a listener reads this commit's view and range.
  const told = useRef<{ view: View; range: ZoomRange } | null>(null);
  useLayoutEffect(() => {
    const now = { view: camera.get(), range: camera.zoomRange() };
    const was = told.current;
    told.current = now;
    if (was && !(sameView(was.view, now.view) && sameRange(was.range, now.range))) changes.emit();
  });
  return camera;
}

/** Props for `<CameraInput>`. */
export interface CameraInputProps {
  hostRef: RefObject<HTMLElement | null>;
  /** Published to the host's camera registry while its scope is the active
   *  one, so chrome acting on "the camera" acts on the one last used. */
  camera: CameraView;
  frame: WorldFrame;
  /** A primary-button press released without crossing the drag threshold, at
   *  the world point it landed on. */
  onTap?: (world: Point) => void;
  /** Which gestures the camera takes. Omitted, all but `home`. */
  gestures?: CameraGestures;
  /** Returns the camera to where it opened; what the `home` gesture runs. */
  onHome?: () => void;
  /** Weasel contributions whose input the camera's dispatcher routes: their actions, deps, bindings, and the
   *  affordances their layers' `hitTest`s claim, in the frame-local world. Nothing of them is painted. */
  contributions?: readonly SurfaceContribution[] /** The view id the pointer over the camera is published under, as its `CameraContext` gives it. Omitted, one of its
   *  own. */;
  viewId?: string;
}

/**
 * Mounts the dispatcher on `hostRef` and routes the camera's gestures through
 * it. Render it inside a `<CameraScope>`; with no actions registry in scope it
 * renders nothing.
 */
export function CameraInput(props: CameraInputProps) {
  const registry = useActionsRegistry();
  if (!registry) return null;
  return <CameraDispatch {...props} registry={registry} />;
}

function CameraDispatch({
  hostRef,
  camera,
  frame,
  onTap,
  onHome,
  gestures,
  contributions,
  viewId: givenViewId,
  registry,
}: CameraInputProps & { registry: ActionsRegistry }) {
  const ownViewId = useCameraViewId();
  const viewId = givenViewId ?? ownViewId;
  const frameRef = useLatest(frame);
  const onTapRef = useLatest(onTap);
  const onHomeRef = useLatest(onHome);
  const {
    drag,
    wheel,
    trackpadPinch: padPinch,
    touchPinch,
    tap: taps,
    home,
  } = resolveGestures(gestures);
  const homes = home && onHome !== undefined;
  const labMenu = useContext(LabContextMenusContext);

  useDepSource('view', () => camera);
  useDepSource('rootView', () => camera);
  useDepSource('menuHost', () => labMenu ?? undefined);

  // In the host's layout px, which an ancestor transform's scale is taken out of.
  const clientToLocal = useMemo(
    () => (cx: number, cy: number) => clientToHost(hostBox(hostRef.current), cx, cy),
    [hostRef],
  );
  const clientToWorld = useMemo(
    () => (cx: number, cy: number) => {
      const local = clientToLocal(cx, cy);
      if (!local) return null;
      const [x, y] = screenToWorld(local.x, local.y, viewToTransform(camera.get()));
      return { x, y };
    },
    [clientToLocal, camera],
  );
  useDepSource('worldToClient', () => (x: number, y: number) => {
    const box = hostBox(hostRef.current);
    if (!box) return null;
    const [sx, sy] = worldToScreen(x, y, viewToTransform(camera.get()));
    return hostToClient(box, sx, sy);
  });

  const declined = useCameraActions(registry, {
    gestures: { drag, wheel, padPinch, touchPinch, taps: taps && onTap !== undefined, homes },
    labMenu: Boolean(labMenu),
    onTap: (world) => onTapRef.current?.(frameLocalToWorld(world, frameRef.current)),
    onHome: () => onHomeRef.current?.(),
  });

  const routed = useCameraContributions(contributions, registry, camera, hostRef);
  // What a contribution registers here is its own, and stays live.
  const contributed = useMemo(
    () =>
      new Set(
        Array.from(routed.entriesById.values()).flatMap((c) => (c.actions ?? []).map((a) => a.id)),
      ),
    [routed.entriesById],
  );
  useDeclinedCameraActions(registry, declined, contributed);
  // A press opens a gesture and captures the pointer, which takes the click from the content under it: only a camera
  // with something to do with a press listens for one.
  const presses = useCameraPointerDemand(registry, routed.entriesById);
  const channels = useMemo(
    () => ({ pointer: presses, hover: true, contextMenu: Boolean(labMenu), ingest: false }),
    [presses, labMenu],
  );
  useGestureDispatcher({
    canvasRef: hostRef,
    actions: registry,
    ...routed,
    clientToWorld,
    clientToLocal,
    channels,
  });

  const { affordanceAt } = routed;
  useTouchClaims(hostRef, {
    scrolls: !drag,
    pinch: touchPinch,
    claimAt:
      affordanceAt &&
      ((cx, cy) => {
        const at = clientToWorld(cx, cy);
        return at !== null && affordanceAt(at) !== null;
      }),
  });
  usePublishPointer(hostRef, clientToWorld, frame, viewId);
  usePublishCamera(camera);

  // Input that lands outside the camera's element — an annotation target's
  // box, portalled into the surface — reaches this camera's dispatcher
  // through here.
  useCameraWheel(hostRef);

  return null;
}

/**
 * Publish the pointer over `hostRef` into the store in scope, in the
 * instrument's world, as `viewId`, through core's `usePublishPointer`.
 */
export function usePublishPointer(
  hostRef: RefObject<HTMLElement | null>,
  clientToLocal: (cx: number, cy: number) => Point | null,
  frame: WorldFrame,
  viewId: string,
): void {
  usePublishPointerOf(hostRef, (_pointer, cx, cy) => {
    const local = clientToLocal(cx, cy);
    return local && { world: frameLocalToWorld(local, frame), viewId };
  });
}

/** The pointer as a frame-local point, or `null` when there is none or it is
 *  over `viewId` itself. */
export function pointerElsewhere(
  p: PointerWorldPos,
  viewId: string,
  frame: WorldFrame,
): Point | null {
  if (!p || p.viewId === viewId) return null;
  return frameLocalToWorld(p.world, frame);
}

export type { ViewportSize };
