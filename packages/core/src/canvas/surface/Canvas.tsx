/**
 * Low-level GPU surface (WebGL 2 or WebGPU) + viewport primitive. Composes layers into a single render pass,
 * applies a view transform, and delivers hover to the layers that ask for it. It routes no
 * gesture: `<SceneCanvas>` mounts the gesture dispatcher on this same element. Canvas owns NO
 * scene-shaped state — selection, picking, kind registry, scene-aware overlays all live in
 * `<SceneCanvas>`, which wraps it.
 *
 * The `layers` prop is a map keyed by slot name, every slot already a layer. Standard slots
 * render at a canonical position; custom entries (any other key, value carrying `.layer`) insert
 * at `after`/`before` an existing slot, defaulting to the top.
 *
 * @internal Not a consumer surface; consumers mount `<SceneCanvas>`.
 */

import { forwardRef, useCallback, useEffect, useInsertionEffect, useLayoutEffect, useRef, useState } from 'react';
import type React from 'react';
import type { RenderLayer } from 'core/layers/render';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { useMountedCanvas } from '../backend/mountedCanvases';
import { useChromeColors, type CanvasChromeColors } from '../backend/useChromeColors';
import { useViewHelpers } from '../viewWiring/useViewHelpers';
import { useViewLayerGate } from '../viewWiring/useViewLayerGate';
import { useSurfaceInput } from './useSurfaceInput';
import { useOptionalViewRegistry, type ChromeLayerSlot } from '../subviews/viewRegistry';
import { isCustomEntry } from '../layers/layerSlots';
import { useCanvasSurface } from '../backend/useCanvasSurface';
import type { CanvasHelpers } from '../viewWiring/useViewHelpers';
import type { CanvasProps } from './canvasProps';
import type { CanvasDebugSink } from '../../debug/types';
import { useLatest } from '@weasel-js/react';
import { SurfaceCanvas } from './SurfaceCanvas';
import { useSurfaceSize } from './useSurfaceSize';
import type { SelectionApi } from '@weasel-js/routing';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import { useDebugSink } from '../../debug/useDebugSink';
import { useToolCursor } from '../layers/useToolCursor';
import { useCanvasElements } from './useCanvasElements';
import { alwaysVisible, useExtraLayers } from '../layers/useExtraLayers';
import { usePaintedCursor } from '../layers/usePaintedCursor';
import { useCanvasHandle } from './useCanvasHandle';
import { composeLayers, useComposedLayers, useSlotLayers } from '../layers/useLayerStack';
import { useViewRegistrySurface } from '../subviews/useViewRegistrySurface';
import { useCanvasPaint, usePaintedVersion } from '../frame/useCanvasPaint';
import { useLayerHover } from '../hud/layerHover';
import { useClientToWorld } from '../viewWiring/useClientToWorld';
import { useCanvasWorker, type WorkerStack } from '../renderWorker/stack/useWorkerStack';
import { useReclamp } from '../viewWiring/useCanvasView';
import { WorkerCanvasStack } from '../renderWorker/stack/WorkerCanvasStack';

export type { CanvasProps, CanvasRetainOptions } from './canvasProps';

const NO_SELECTION: SelectionApi['current'] = [];

function CanvasInner<TPose>(
  props: CanvasProps<TPose>,
  ref: React.ForwardedRef<CanvasExtensionApi>,
) {
  if ((props.clientToWorld === undefined) !== (props.worldToClient === undefined)) {
    throw new Error('Canvas requires clientToWorld and worldToClient overrides together');
  }
  const {
    paintInto, inputElement, tools, viewState, style, getIsVisible, layerVisibility, layerOrder,
    helpersRef, debugSinkRef,
    poseDescriptor: geometry = AUTO_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>,
  } = props;

  const { sink: debugSink, overlay: debugOverlay, frameStats, getDebug } = useDebugSink(props.debug);
  const [canvasKey] = useState<object>(() => ({}));
  const elements = useCanvasElements(paintInto, inputElement);
  const { canvasRef, ownCanvasRef, detached } = elements;
  const { width, height } = useSurfaceSize(props, ownCanvasRef);

  // Read by `hitTestExtras`, which is built once and must see live values.
  const helpersForLayersRef = useRef<CanvasHelpers<TPose> | null>(null);
  const dimsRef = useLatest({ width, height });
  // Which layers reach the screen, and which chrome within them: asked by the
  // paint and by every hit-test.
  const gateRef = useLatest({ getIsVisible, layerVisibility, layerOrder });

  // The frame loop paints; a committed render only marks the surface dirty, so
  // no prop can reach the paint without repainting it. The thunk defers to
  // `useCanvasPaint` below, which needs inputs this render has not computed yet.
  const viewRegistry = useOptionalViewRegistry();
  const paintRef = useRef<() => boolean>(() => false);
  const chromeRef = useRef<CanvasChromeColors | null>(null);
  // Ahead of the surface, whose resize paint would otherwise show the view before it is held in its bounds.
  useReclamp(viewState.reclamp);
  const {
    lease, requestRedraw, repaint, paintNow, contentPending, subscribeFrame, subscribeBeforePaint, subscribeResume,
  } = useCanvasSurface(
    useCallback(() => {
      if (viewRegistry) for (const view of viewRegistry.list()) view.reclamp?.();
      chromeRef.current?.refresh();
      return paintRef.current();
    }, [viewRegistry]),
    { syncPaint: props.syncPaint ?? false, target: canvasRef, dpr: props.dpr, redrawOn: props.redrawOn, shaders: props.shaders, onCommit: 'redraw', size: { width, height },
      // A worker's stack reads its page canvases' ids at once, which WebGPU cannot.
      backend: props.worker ? 'webgl2' : props.backend },
  );
  const chrome = useChromeColors(canvasRef, props.chromeColors, requestRedraw);
  useInsertionEffect(() => { chromeRef.current = chrome; }, [chrome]);
  const { getPaintedVersion, markPainted } = usePaintedVersion(props.contentVersion);

  const {
    viewRef, setView, getView, subscribeView,
    adoptControlled, announceControlled, clearSubscribers,
  } = viewState;

  const toWorld = useClientToWorld(canvasRef, props.clientToWorld, viewRef, detached ? undefined : dimsRef);

  useMountedCanvas(canvasRef, getView);

  const { paintedCursor, paintedCursorLayer, cursorSink, cursorLayerPainted } = usePaintedCursor(canvasRef, layerVisibility, layerOrder);

  const frame = { viewRef, dimsRef, helpersRef: helpersForLayersRef };

  // One view's overlay-aware state. A hook, so N views are N components each
  // calling it once — not a loop in this body.
  const { stack: layers, slots } = useSlotLayers(props.layers, props.sceneLayers, tools, props.backgroundFill, props.decorationLayer);
  const above = { viewRegistry, debugOverlay, cursorLayer: paintedCursorLayer };
  const stackInputs = useRef({ layers, above });
  useInsertionEffect(() => { stackInputs.current = { layers, above }; });
  const compose = useCallback((extras: ReadonlySet<RenderLayer<unknown>>) => {
    const current = stackInputs.current;
    return composeLayers(current.layers, current.above, extras);
  }, []);
  const { extrasRef, extrasVersion, registerLayer, painted, isLayerPainted, hitTestExtrasIn, pressIn } =
    useExtraLayers(gateRef, useLatest(slots), compose);
  const chromeSlots = useLatest(props.layers);
  const paintsChrome = useCallback((slot: ChromeLayerSlot, stack?: readonly RenderLayer<unknown>[]) => {
    const carrier = slot === 'selectionOverlay' ? chromeSlots.current.selectionOverlay : chromeSlots.current.pathEditingOverlay;
    return !isCustomEntry(carrier) || (stack ?? painted()).includes(carrier.layer);
  }, [chromeSlots, painted]);
  const layerGate = useViewLayerGate(layerVisibility, layerOrder, () => layers);
  const { helpers: viewHelpers } = useViewHelpers<TPose>({
    adapter: props.adapter, geometry, boundsOf: props.boundsOf, boundsOfPose: props.boundsOfPose,
    nodes: props.nodes, gestureSource: props.gestureSource, previewPoseExtra: props.previewPoseExtra,
    getScale: () => viewRef.current.scale,
    selection: () => props.selection?.current ?? NO_SELECTION,
    getIsVisible: () => gateRef.current.getIsVisible?.() ?? alwaysVisible,
    layerIsPainted: layerGate?.layerIsPainted,
    layerRank: layerGate?.layerRank,
    drawnNow: props.drawnNow && (() => props.drawnNow!(null)),
    chromeColor: chrome.color,
  });
  const helpersForLayers: CanvasHelpers<TPose> = {
    ...viewHelpers, paintsChrome, getDebug: () => debugSink, canvasKey, viewId: null,
    ...(layerGate ? { getSceneLayerRanks: layerGate.layerRanks } : {}),
  };

  const layersWithDebug = useComposedLayers(layers, {
    ...above, extrasRef, extrasVersion,
  }, requestRedraw);
  useViewRegistrySurface(viewRegistry, layers, frame, {
    requestRedraw, subscribeFrame, hitTestExtrasIn, pressIn, painted, extrasRef, paintsChrome,
    clientToWorld: toWorld, setView: viewState.setViewFromInput, canSetView: viewState.writable,
  });

  const { stack, stackRef, handleWorker } = useCanvasWorker(props.worker, layersWithDebug, layerOrder, {
    top: { canvas: ownCanvasRef, lease }, viewRef, dims: () => dimsRef.current, requestRedraw, subscribeResume, paintNow, contentPending,
  });
  // A callback ref can focus the element as soon as the handle is published.
  const hover = useLayerHover(layersWithDebug, { viewRef, toWorld, layerVisibility, layerOrder, dims: { width, height } });
  useSurfaceInput(canvasRef, {
    focusOnPress: props.autoFocusOnPointerDown ?? true,
    onFocus: props.onFocus,
    onBlur: props.onBlur,
    ...hover,
  });

  // Everything the paint, hit-testing and the view registry read that a React
  // render owns. `useLatest` and the insertion effect below publish committed
  // renders only, ahead of every layout effect in the commit, any of which may
  // ask for a sync paint.
  const paintInputsRef = useLatest({
    layers: layersWithDebug, width, height, debugSink, frameStats,
    dpr: props.dpr, layerGroups: props.layerGroups, shaders: props.shaders,
    flattenTolerance: props.flattenTolerance, retain: props.retain, imageMinification: props.imageMinification,
    tileBudget: props.tileBudget,
  });
  useInsertionEffect(() => {
    adoptControlled();
    helpersForLayersRef.current = helpersForLayers;
  });
  usePublishedRefs({ helpersRef, debugSinkRef }, { helpers: helpersForLayers, debugSink });
  useLayoutEffect(() => {
    announceControlled();
  });

  const readIdsRef = useCanvasPaint(paintRef, lease, elements, { ...frame, inputsRef: paintInputsRef, gateRef }, markPainted, { repaint, paintNow, contentPending }, stackRef);
  useCanvasHandle(ref, { ...elements, inputElement, paintCanvas: paintInto?.canvas }, frame, {
    hitTestExtrasIn, clientToWorld: toWorld, requestRedraw, subscribeFrame, subscribeBeforePaint,
    subscribeResume, registerLayer, isLayerPainted, getView, setView, subscribeView,
    getPaintedVersion, paintedCursor, cursorSink, getDebug, canvasKey,
  }, readIdsRef, handleWorker);
  useEffect(() => clearSubscribers, [clearSubscribers]);

  useToolCursor(cursorSink, tools, canvasRef, detached ? null : style?.cursor, cursorLayerPainted);

  if (detached) return null;
  return <CanvasSurface {...props} stack={stack} setCanvas={elements.setOwnCanvas} />;
}

/** The element a canvas paints into: one `<canvas>`, or in worker mode the stack of them. */
function CanvasSurface(
  props: Pick<CanvasProps<unknown>, 'width' | 'height' | 'tabIndex' | 'aria-label' | 'className' | 'style'>
    & { stack: WorkerStack | null; setCanvas: (el: HTMLCanvasElement | null) => void },
) {
  const { stack, setCanvas, width, height, className, style } = props;
  const focus = { tabIndex: props.tabIndex ?? 0, 'aria-label': props['aria-label'], input: true };
  if (stack) {
    return (
      <WorkerCanvasStack
        stack={stack} width={width} height={height} className={className} style={style}
        top={<SurfaceCanvas ref={setCanvas} {...focus} />}
      />
    );
  }
  return <SurfaceCanvas ref={setCanvas} width={width} height={height} {...focus} className={className} style={style} />;
}

interface Published<TPose> {
  helpers: CanvasHelpers<TPose>;
  debugSink: CanvasDebugSink | null;
}

/** Write `values` into the caller's refs on every commit, and clear what is still ours there on unmount. */
function usePublishedRefs<TPose>(
  refs: Pick<CanvasProps<TPose>, 'helpersRef' | 'debugSinkRef'>,
  values: Published<TPose>,
): void {
  usePublishedRef(refs.helpersRef, values.helpers);
  usePublishedRef(refs.debugSinkRef, values.debugSink);
}

function usePublishedRef<T>(ref: { current: T | null } | undefined, value: T | null): void {
  const published = useRef(new WeakMap<{ current: T | null }, T | null>());
  useInsertionEffect(() => {
    if (!ref) return;
    published.current.set(ref, value);
    ref.current = value;
  });
  useLayoutEffect(() => {
    if (!ref) return;
    const values = published.current;
    ref.current = values.get(ref) ?? null;
    return () => {
      if (ref.current === values.get(ref)) ref.current = null;
    };
  }, [ref]);
}

/** Forward-ref'd `<canvas>` wrapper. Generic over the pose type, inferred from the
 *  `adapter` prop. */
export const Canvas = forwardRef(CanvasInner) as <TPose = unknown>(
  props: CanvasProps<TPose> & { ref?: React.ForwardedRef<CanvasExtensionApi> },
) => ReturnType<typeof CanvasInner>;

