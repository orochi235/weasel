import { contextMenuAction } from '@weasel-js/core';
import type { Vec3 } from '@weasel-js/geom/3d';
import {
  type Camera3d,
  type Camera3dDep,
  clampCamera,
  createCameraRigActions,
  type OrbitLimits,
} from '@weasel-js/kernel3d';
import { claimAttribute, useKitSettings, useLatest, watchResize } from '@weasel-js/react';
import type { ActionsRegistry } from '@weasel-js/routing';
import {
  useActionsRegistry,
  useDepSource,
  useGestureDispatcher,
  type Yoke,
} from '@weasel-js/routing/react';
import {
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useInsertionEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { LabContextMenusContext } from '../lab/labContextMenus';
import { useSurfaceOptional } from '../surface/useSurfaceTile';
import { CameraScope } from './CameraInput';
import { useCameraWheel } from './CameraWheelContext';
import { useCameraContributions } from './cameraContributions';
import { type CameraGestures, resolveGestures, touchMode } from './cameraGestures';
import { useCameraPointerDemand } from './cameraPointerDemand';
import { useRangeChanges } from './cameraRange';
import { usePublishCamera } from './cameraRegistry';
import { useTouchClaims } from './cameraTouchClaims';
import { clientSize } from './hostBox';
import { orbitZoomView } from './orbitZoom';
import { TransformChangesContext } from './transformChanges';
import type { ViewportSize } from './worldSpec';

/** Props for `<Orbit>`. */
export interface OrbitProps {
  view: Camera3d;
  onViewChange: (v: Camera3d) => void;
  /** How far the camera turns and travels. Omitted fields are kernel3d's
   *  `DEFAULT_ORBIT_LIMITS`. */
  limits?: Partial<OrbitLimits>;
  /** The scene's up, which a pan and a dolly slide the target against: the same axis as its `World3d.up`. Default
   *  +y. */
  up?: Vec3;
  /** Where the camera opened: what the `home` gesture returns it to, and the
   *  distance the zoom chrome reads as 100%. Omitted, the `home` gesture does
   *  nothing and the chrome reads the camera as it stands. */
  home?: () => Camera3d | null;
  /** The element the scene is drawn in, when that is not the camera's whole
   *  element — a pane beside a timeline, say. Gestures land on it, and the
   *  camera measures its pans and anchors its dolly against it, so a renderer
   *  projecting into this pane sees the point under the pointer stay put.
   *  Omitted, the camera's own element. */
  viewport?: HTMLElement | null;
  /** Fired whenever the viewport is measured at a non-zero size, in client
   *  px, the space its gestures read the pointer in. */
  onResize?: (viewport: ViewportSize) => void;
  /** Handed the camera's element. */
  hostRef?: { current: HTMLDivElement | null };
  /** Drawn over the content, after it. */
  overlay?: ReactNode;
  /** The scene: whatever draws through the camera, filling its element. */
  children?: ReactNode;
  /** A yoke to join, from `useYoke()`: cameras on one yoke share their tool
   *  and gesture in flight. Omitted, this one keeps its own. */
  yoke?: Yoke;
  /** Which gestures the camera takes; the rest reach the page. Omitted, all of
   *  them. */
  gestures?: CameraGestures;
}

/**
 * An orbit camera over a 3D scene — what `<Stage>` is for DOM content of a
 * fixed size. A drag turns the camera about its target and Shift+drag pans the
 * target; the wheel and a pinch dolly; a double click goes home. All of it
 * routes through weasel's gesture dispatcher with kernel3d's camera actions,
 * on a `camera3d` dep this element's input scope provides. The camera is plain
 * numbers (`Camera3d`) a renderer projects however it likes.
 */
export function Orbit({
  view,
  onViewChange,
  limits,
  up,
  home,
  viewport,
  onResize,
  hostRef,
  overlay,
  children,
  yoke,
  gestures,
}: OrbitProps) {
  const host = useRef<HTMLDivElement | null>(null);
  const setHost = useCallback(
    (el: HTMLDivElement | null) => {
      host.current = el;
      if (hostRef) hostRef.current = el;
    },
    [hostRef],
  );
  // The element outlives every render of this component, so it is read once.
  const [hostEl, setHostEl] = useState<HTMLDivElement | null>(null);
  useLayoutEffect(() => setHostEl(host.current), []);
  const areaEl = viewport ?? hostEl;
  // A new ref object when the viewport changes, which is what rebinds the
  // dispatcher onto it.
  const area = useMemo(() => ({ current: areaEl }), [areaEl]);
  const touch = touchMode(resolveGestures(gestures, { home: true }));
  useEffect(() => {
    // A caller's viewport may carry a touch policy of its own, which it gets back.
    return viewport ? claimAttribute(viewport, 'data-lk-touch', touch).release : undefined;
  }, [viewport, touch]);

  const surface = useSurfaceOptional();
  const onResizeRef = useLatest(onResize);
  const transformChanges = useContext(TransformChangesContext);
  useEffect(() => {
    const el = areaEl;
    if (!el) return;
    const measure = () => {
      const size = clientSize(el);
      if (size) onResizeRef.current?.(size);
      // A viewport that resized cuts its tiles differently without moving one.
      surface?.invalidateRects();
    };
    measure();
    // An ancestor transform changes the client size with no resize to observe: a `<Stage>` around says when it
    // zooms, and a page changing any other says so with a window resize, as for a `<CanvasStack>`.
    const win = el.ownerDocument.defaultView;
    win?.addEventListener('resize', measure);
    const unwatchTransform = transformChanges?.(measure);
    const unwatchResize = watchResize(el, measure);
    return () => {
      win?.removeEventListener('resize', measure);
      unwatchTransform?.();
      unwatchResize();
    };
  }, [areaEl, onResizeRef, surface, transformChanges]);

  // The scene sits outside the camera's input scope: a canvas drawn in it — a
  // diagram beside the viewport — would otherwise hear the camera's bindings.
  return (
    <>
      <CameraScope yoke={yoke} own>
        <OrbitInput
          hostRef={area}
          view={view}
          onViewChange={onViewChange}
          limits={limits}
          up={up}
          home={home}
          gestures={gestures}
        />
      </CameraScope>
      <div ref={setHost} className="lk-orbit">
        {viewport ? (
          children
        ) : (
          <div className="lk-orbit__scene" data-lk-touch={touch}>
            {children}
          </div>
        )}
        {overlay}
      </div>
    </>
  );
}

interface OrbitInputProps {
  hostRef: RefObject<HTMLElement | null>;
  view: Camera3d;
  onViewChange: (v: Camera3d) => void;
  limits?: Partial<OrbitLimits>;
  up?: Vec3;
  home?: () => Camera3d | null;
  gestures?: CameraGestures;
}

function OrbitInput(props: OrbitInputProps) {
  const registry = useActionsRegistry();
  if (!registry) return null;
  return <OrbitDispatch {...props} registry={registry} />;
}

const NO_LIMITS: Partial<OrbitLimits> = {};
/** A 3D host's world is its client space; kernel3d's deps cast rays from it. */
const IDENTITY = (x: number, y: number) => ({ x, y });

/** Client px from `el`'s top-left, an ancestor transform's scale left in: the space the camera's `size` reads, so a
 *  wheel's or a pinch's anchor lands where it is on screen. */
function clientOffsetIn(el: HTMLElement | null, cx: number, cy: number): { x: number; y: number } {
  const r = el?.getBoundingClientRect();
  return r ? { x: cx - r.left, y: cy - r.top } : { x: cx, y: cy };
}

function OrbitDispatch({
  hostRef,
  view,
  onViewChange,
  limits,
  up,
  home,
  gestures,
  registry,
}: OrbitInputProps & { registry: ActionsRegistry }) {
  const {
    drag,
    wheel,
    trackpadPinch,
    touchPinch,
    home: homeGesture,
  } = resolveGestures(gestures, {
    home: true,
  });
  // With nowhere to go, a double click is the page's.
  const homes = homeGesture && home !== undefined;
  const labMenu = useContext(LabContextMenusContext);

  // Written by each commit and by `set`, ahead of the render it asks for — two
  // writers, so not `useLatest`. As `useCameraView`'s.
  const live = useRef({ view, onViewChange, limits, up, home, hostRef });
  useInsertionEffect(() => {
    live.current = { view, onViewChange, limits, up, home, hostRef };
  });

  const camera3d = useMemo<Camera3dDep>(() => {
    const set = (next: Camera3d): void => {
      const clamped = clampCamera(next, live.current.limits);
      live.current.view = clamped;
      live.current.onViewChange(clamped);
    };
    return {
      get: () => live.current.view,
      set,
      size: () => clientSize(live.current.hostRef.current) ?? { width: 1, height: 1 },
      limits: () => live.current.limits ?? NO_LIMITS,
      up: () => live.current.up,
      home: () => live.current.home?.() ?? null,
    };
  }, []);
  const orbitZoom = useMemo(
    () =>
      orbitZoomView({
        get: camera3d.get,
        // Not through `camera3d.set`, which clamps the whole camera: a zoom moves the distance alone, and clamps that.
        set: (next) => {
          live.current.view = next;
          live.current.onViewChange(next);
        },
        home: () => live.current.home?.() ?? null,
        limits: () => live.current.limits ?? NO_LIMITS,
        hostSize: () => clientSize(live.current.hostRef.current),
      }),
    [camera3d],
  );
  // Its range follows the distance limits and the home, both props.
  const rangeChanges = useRangeChanges(orbitZoom.zoomRange);
  const zoomView = useMemo(
    () => ({ ...orbitZoom, subscribe: rangeChanges.subscribe }),
    [orbitZoom, rangeChanges],
  );

  const kitSettings = useLatest(useKitSettings());
  useDepSource('camera3d', () => camera3d);
  useDepSource('kitSettings', () => kitSettings.current);
  useDepSource('menuHost', () => labMenu ?? undefined);

  const actions = useMemo(
    () => [
      ...(labMenu !== null ? [contextMenuAction] : []),
      ...createCameraRigActions({ drag, wheel, trackpadPinch, touchPinch, doubleClick: homes }),
    ],
    [drag, wheel, trackpadPinch, touchPinch, homes, labMenu],
  );

  useEffect(() => {
    const offs = actions.map((a) => registry.register(a));
    return () => {
      for (const off of offs) off();
    };
  }, [registry, actions]);

  // Only what its host passes down: a 3D camera has no 2D contributions of its own.
  const routed = useCameraContributions(undefined, registry, zoomView, hostRef);
  const presses = useCameraPointerDemand(registry, routed.entriesById);
  useGestureDispatcher({
    canvasRef: hostRef,
    actions: registry,
    ...routed,
    clientToWorld: IDENTITY,
    clientToLocal: useMemo(
      () => (cx: number, cy: number) => clientOffsetIn(hostRef.current, cx, cy),
      [hostRef],
    ),
    channels: useMemo(
      () => ({
        pointer: presses,
        ingest: false,
        contextMenu: labMenu !== null,
      }),
      [presses, labMenu],
    ),
  });

  const { affordanceAt } = routed;
  useTouchClaims(hostRef, {
    scrolls: !drag,
    pinch: touchPinch,
    claimAt: affordanceAt && ((cx, cy) => affordanceAt(IDENTITY(cx, cy)) !== null),
  });
  usePublishCamera(zoomView);
  useCameraWheel(hostRef);
  return null;
}
