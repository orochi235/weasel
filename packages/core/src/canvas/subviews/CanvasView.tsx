/**
 * `<CanvasView>` — a second view on an existing canvas: its own camera over a
 * rect of the surface, with input routed to it.
 *
 * Mount one inside `<SceneCanvas>`, or declare the same thing through the
 * surface's `views` prop, which renders one of these per descriptor.
 */
import {
  useCallback, useContext, useEffect, useImperativeHandle, useInsertionEffect, useLayoutEffect, useMemo, useRef,
} from 'react';
import type { Dims, RenderLayer } from 'core/layers/render';
import { IDENTITY_VIEW, type View } from 'core/viewport/view';
import { createViewportLayer, placeViewport } from 'domains/viewports/viewportLayer';
import type { ResolvableView } from 'domains/viewports/viewResolver';
import { NO_SELECTION } from 'core/selection/viewerSelection';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { useViewHelpers, type CanvasViewHelpers } from '../viewWiring/useViewHelpers';
import { debugSinkFrom, viewEnvelope } from '../nodeDraw/drawEnvelope';
import { debugInView, releaseDebugView, type DebugViewPlacement } from '../../debug/debugViews';
import type { DebugSink } from '../../debug/types';
import { chromeColorFrom, type ChromeColorReader } from 'core/selection/chromeColors';
import { useViewAim } from '../viewWiring/useViewAim';
import { useViewColorAt } from '../pixelReads/useViewColorAt';
import { useViewPicking } from '../viewWiring/useViewPicking';
import { useViewDispatchDeps, useViewOwnDeps } from '../viewWiring/useViewOwnDeps';
import { useViewDispatcher } from '../viewWiring/useViewDispatcher';
import type { DepRegistry } from '@weasel-js/routing';
import { useOptionalDepRegistry } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { useOptionalViewInputs, type SurfaceViewInputs } from './viewInputs';
import type { CanvasViewProps, ViewRect, ViewShape } from './canvasViewProps';
export type { CanvasViewProps, ViewRect, ViewShape } from './canvasViewProps';
import { NO_RECT, useViewNesting } from '../viewWiring/useViewNesting';
import { useViewClientMaps } from '../viewWiring/useViewClientMaps';
import {
  AddedViewRegistrationContext, useOptionalViewRegistry,
  UNMEASURED_DIMS,
  type ViewRegistration,
  type ViewRegistry,
} from './viewRegistry';

/** What a view builds its helpers from outside a surface: nothing but the
 *  default geometry, which answers `null` for every lookup. */
// A view outside a surface has no inputs to inherit — including a selection,
// so it falls back to owning one.
const NO_INPUTS: Omit<SurfaceViewInputs, 'selectionApi'> = {
  adapter: undefined,
  geometry: AUTO_POSE_DESCRIPTOR as unknown as PoseDescriptor<unknown>,
  boundsOf: undefined,
};

const ALWAYS_VISIBLE = (): boolean => true;

const ALL_LAYERS = (s: readonly RenderLayer<unknown>[]): readonly RenderLayer<unknown>[] => s;


/** The surface's bounds resolvers, asked for this view's camera. */
function useCameraBounds(inputs: SurfaceViewInputs | null, camera: () => View) {
  const surfaceBoundsOf = inputs?.boundsOf;
  const boundsOf = useMemo(
    () => (surfaceBoundsOf ? (id: string) => surfaceBoundsOf(id, camera()) : undefined),
    [surfaceBoundsOf, camera],
  );
  const surfaceBoundsOfPose = inputs?.boundsOfPose;
  const boundsOfPose = useMemo(
    () => (surfaceBoundsOfPose
      ? (id: string, pose: unknown) => surfaceBoundsOfPose(id, pose, camera())
      : undefined),
    [surfaceBoundsOfPose, camera],
  );
  return { boundsOf, boundsOfPose };
}

function debugPlacement(placement: ResolvableView): DebugViewPlacement {
  const { width, height } = placement.rect;
  const local = { width, height };
  return {
    size: local,
    render: (draw) => placeViewport(placement, draw(placement.view, local)),
  };
}

/** The viewport node that paints a view: what it draws, through its camera, in its rect. */
function viewLayer({
  id, label, parent, shape, background, paintedStack, cameraAt, rectAt, frameIn, helpersRef, debugRoot,
}: {
  id: string;
  label: string | undefined;
  parent: string | undefined;
  shape: ViewShape | undefined;
  background: CanvasViewProps['background'];
  paintedStack: () => readonly RenderLayer<unknown>[];
  cameraAt: (outer: View, dims: Dims) => View;
  rectAt: (outer: View, dims: Dims) => ViewRect;
  frameIn: (outer: View, dims: Dims) => { clip?: ViewRect; within?: readonly ViewRect[] } | null;
  helpersRef: { readonly current: CanvasViewHelpers<unknown> };
  debugRoot: { current: DebugSink | null };
}) {
  return createViewportLayer<unknown, unknown>({
    id,
    label: label ?? id,
    source: paintedStack,
    view: cameraAt,
    bounds: (outer, dims) => rectAt(outer, dims),
    ...(shape !== undefined ? { shape } : {}),
    ...(parent !== undefined ? {
      clip: (outer: View, dims: Dims) => frameIn(outer, dims)?.clip ?? NO_RECT,
      within: (outer: View, dims: Dims) => frameIn(outer, dims)?.within ?? [],
    } : {}),
    // The surface half of the envelope passes through; the view half is
    // this view's, so its layers paint its chrome rather than the
    // surface's.
    data: (outer, pane) => {
      const root = debugSinkFrom(outer);
      if (root) debugRoot.current = root;
      return viewEnvelope(outer, helpersRef.current, id, root && pane ? debugPlacement(pane) : undefined);
    },
    ...(background !== undefined ? { background } : {}),
  }, true);
}

function useViewRegistrationEffects(registry: ViewRegistry | null, registration: ViewRegistration): void {
  // One owner for every registration this view builds, so an id it lets go of in a rebuild comes back to it.
  const owner = useRef<object>({}).current;
  const added = useContext(AddedViewRegistrationContext);
  useEffect(() => {
    if (!registry) return;
    const unregister = registry.register(registration, owner);
    added?.(registration.layer);
    return () => {
      added?.(undefined);
      unregister();
    };
  }, [registry, registration, owner, added]);

  // Replacing a registration preserves its in-flight gestures.
  const { dispatcher } = registration.target;
  useEffect(() => () => dispatcher.cancelAll('cancel'), [dispatcher]);

  // The surface paints this view from `live`, so any committed render of it —
  // a controlled camera, its bounds, its layer gate — needs a frame.
  useEffect(() => {
    registry?.surface()?.requestRedraw();
  });
}

function useViewDebug(
  id: string, registry: ViewRegistry | null, depRegistryRef: { readonly current: DepRegistry | null },
) {
  const debugRoot = useRef<DebugSink | null>(null);
  useEffect(() => () => releaseDebugView(debugRoot.current, id), [id]);
  const getDebug = useCallback(() => {
    const sink = depRegistryRef.current?.get('debug') ?? debugSinkFrom(registry?.surface()?.helpers?.());
    if (sink) debugRoot.current = sink;
    return debugInView(sink, id) ?? undefined;
  }, [depRegistryRef, id, registry]);
  return { debugRoot, getDebug };
}

/**
 * One view on a shared canvas. Owns a camera, contributes the viewport node
 * that paints it, and registers the dispatch record that sends gestures inside
 * its rect to that camera rather than to the canvas's.
 *
 * Renders nothing itself — it is a declaration, and the surface does the
 * drawing. Outside a surface that mounts a view registry it is inert.
 */
export function CanvasView(props: CanvasViewProps): null {
  const {
    id, parent, follows, bounds, shape,
    layers = ALL_LAYERS, layerVisibility, layerOrder, background, order = Infinity, label, cameraRef,
    interactive = true, paint = true, deps,
  } = props;

  const registry = useOptionalViewRegistry();
  const depRegistry = useOptionalDepRegistry();
  const depRegistryRef = useLatest(depRegistry);
  const { debugRoot, getDebug } = useViewDebug(id, registry, depRegistryRef);

  // A view acts on its surface's session; one outside a surface has no selection.
  const inputs = useOptionalViewInputs();
  const shared = inputs?.selectionApi ?? NO_SELECTION;

  // Everything the registration reads is behind a ref: the registration object
  // is registered once and must not churn, but what it answers with has to be
  // the last committed render's.
  const live = useLatest({
    parent, follows, bounds, layers, layerVisibility, layerOrder, shared, deps,
  });

  const {
    frameIn, rectAt, derivedAt, drawnLayers, paintedStack, layerIsPainted, layerGate, layerRank, selectionNow,
  } = useViewNesting(registry, live);

  /** The rect for the surface's current frame — what a client point and a
   *  clamp are measured against outside a draw call. */
  const rectNow = useCallback((): ViewRect => {
    const surface = registry?.surface();
    return rectAt(surface?.view() ?? IDENTITY_VIEW, surface?.dims() ?? UNMEASURED_DIMS);
  }, [registry, rectAt]);

  const {
    getView: camera, setView, setViewFromInput, subscribeView,
    adoptControlled, announceControlled, clearSubscribers, held, aim, setAim, canSetAim, cameraAt, reclamp,
  } = useViewAim({ props, id, registry, derivedAt, rectAt, rectNow });
  useInsertionEffect(adoptControlled);
  useLayoutEffect(announceControlled);
  useEffect(() => clearSubscribers, [clearSubscribers]);
  useImperativeHandle(cameraRef, () => ({ getView: camera, setView, subscribeView }), [camera, setView, subscribeView]);

  const ownDeps = useViewOwnDeps(camera, setViewFromInput, rectNow, layerGate, depRegistryRef, canSetAim);

  const helpersRef = useRef<CanvasViewHelpers<unknown>>(null!);
  const getMultiActive = useCallback(() => helpersRef.current?.getChromeState().multiActive ?? false, []);
  const { dispatcher, own, ruleInputs } = useViewDispatcher(selectionNow, camera, getMultiActive, inputs?.scene);
  const inputsRef = useLatest(inputs);
  const { boundsOf, boundsOfPose } = useCameraBounds(inputs, camera);

  // The surface's element is where the theme lands, so its reading serves every view on it.
  const chromeColor = useCallback<ChromeColorReader>(
    (role) => chromeColorFrom(registry?.surface()?.chromeState(), role), [registry]);
  const { helpers } = useViewHelpers<unknown>({
    ...(inputs ?? NO_INPUTS),
    boundsOf,
    boundsOfPose,
    ...own,
    selection: () => selectionNow().current,
    layerIsPainted,
    layerRank,
    drawnNow: inputs?.drawnNow && (() => inputs.drawnNow!(id)),
    chromeColor,
    getIsVisible: () => inputsRef.current?.chromeCaps?.isVisible(ruleInputs()) ?? ALWAYS_VISIBLE,
  });
  const stackNow = useCallback(() => paintedStack(id), [paintedStack, id]);
  const paintsChrome = useCallback<NonNullable<CanvasViewHelpers<unknown>['paintsChrome']>>(
    (slot, stack) => registry?.surface()?.paintsChrome?.(slot, stack ?? stackNow()) ?? true,
    [registry, stackNow],
  );
  useInsertionEffect(() => {
    helpersRef.current = { ...helpers, paintsChrome, getSceneLayerRanks: layerGate.layerRanks };
  });

  const { toWorld: clientToWorldHere, toLocal: clientToLocalHere, toCanvas, toClient } = useViewClientMaps(registry, rectNow, camera, depRegistryRef);

  const { affordanceAt, classifyTarget, nodeAtPoint } = useViewPicking({
    id, registry, inputs, camera, rectNow, paintedStack: stackNow, layerGate, selectionNow, helpersRef, depRegistryRef,
  });

  const colorAt = useViewColorAt(inputs?.sampling, {
    registry, id, background, drawnLayers, camera, rectNow, helpersRef,
  });
  const dispatchDeps = useViewDispatchDeps({
    layerIsPainted,
    viewId: id, dispatcher, classifyTarget, getDebug, brought: () => live.current.deps, own: ownDeps,
    projected: { nodeAtPoint, worldToClient: toClient, ...(colorAt ? { colorAt } : {}) }, depRegistryRef,
  });

  const registration = useMemo<ViewRegistration>(() => ({
    id,
    ...(parent !== undefined ? { parent } : {}),
    order,
    interactive,
    paint,
    held,
    followsView: () => live.current.follows !== undefined,
    reclamp,
    aim,
    setAim,
    canSetAim,
    layer: viewLayer({
      id, label, parent, shape, background, paintedStack: stackNow, cameraAt, rectAt, frameIn, helpersRef, debugRoot,
    }),
    ...layerGate,
    drawnLayers,
    worldToCanvas: toCanvas,
    target: {
      dispatcher,
      affordanceAt,
      classifyTarget,
      clientToWorld: clientToWorldHere,
      clientToLocal: clientToLocalHere,
      deps: dispatchDeps,
      // Action eligibility is chrome-caps evaluated against this view, so a
      // rule that hides an action in one panel cannot decline a gesture in
      // another.
      getRuleCtx: () => inputsRef.current?.chromeCaps?.ruleCtx(ruleInputs()),
    },
  }), [id, parent, shape, order, interactive, paint, held, aim, setAim, canSetAim, label, background, rectAt, cameraAt, reclamp,
       affordanceAt, classifyTarget, clientToWorldHere, clientToLocalHere, ruleInputs, drawnLayers, stackNow,
       layerGate, inputsRef, helpersRef, frameIn, live, dispatcher, toCanvas, dispatchDeps, debugRoot]);

  useViewRegistrationEffects(registry, registration);
  return null;
}
