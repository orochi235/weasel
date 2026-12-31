import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import type { RefObject } from 'react';
import { useActionsRegistry, useDepSource, useGestureDispatcher } from '@weasel-js/routing/react';
import { clientToCanvasRect, contentBoxOf } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import type { Tool } from '@weasel-js/routing';
import {
  createViewMarkerContribution, viewMarkerAffordance, type ViewApi, type ZoomClampOptions,
} from '@weasel-js/core';
import { viewScreenToWorld, type View } from '@weasel-js/geom';
import { detachedMarkerAt, type DetachedMinimapMarker } from './markers';
import { minimapBindings, createMinimapCenterAction, createMinimapPanAction, createMinimapTouchZoomAction, createMinimapZoomAction } from './actions';

// Unscoped: this dispatcher routes no views, so every input on it is the minimap's.
const MARKER_DRAG = createViewMarkerContribution();
const toolsById = (zoom: boolean): ReadonlyMap<string, Tool> => new Map<string, Tool>([
  ['minimap', { id: 'minimap', eligibility: { always: true }, bindings: minimapBindings('minimap', zoom) }],
  [MARKER_DRAG.id, { id: MARKER_DRAG.id, eligibility: { always: true }, bindings: MARKER_DRAG.bindings }],
]);
const PAN_TOOLS = toolsById(false);
const PAN_ZOOM_TOOLS = toolsById(true);
const PAN_CHANNELS = { wheel: false, pinch: false, contextMenu: false, ingest: false } as const;
const PAN_ZOOM_CHANNELS = { ...PAN_CHANNELS, wheel: true, pinch: true } as const;

/** What `useMinimapInput` reads. */
export interface MinimapInputOptions {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  mainView: View;
  mainViewDims: { width: number; height: number };
  onMainViewChange: (next: View) => void;
  /** The minimap's own camera, through which a client point becomes a world one. */
  fitView: View;
  /** The minimap's CSS-pixel size, its camera's host. */
  size: { width: number; height: number };
  zoom: boolean | ZoomClampOptions;
  /** Other views outlined in the minimap, which a press on takes ahead of the main camera. */
  markers: readonly DetachedMinimapMarker[];
}

/** Wire `<MinimapCanvas>`'s dispatcher: its actions, bound unscoped, moving the
 *  main camera through `rootView`. The minimap's own camera is its `view`, as a
 *  `<CanvasView>`'s is on a surface, so the same actions run in either host.
 *  Returns the client → world map it routes by. */
export function useMinimapInput(opts: MinimapInputOptions): (cx: number, cy: number) => { x: number; y: number } | null {
  const { canvasRef, zoom } = opts;
  const mainViewRef = useLatest(opts.mainView);
  const mainViewDimsRef = useLatest(opts.mainViewDims);
  const onMainViewChangeRef = useLatest(opts.onMainViewChange);
  const fitViewRef = useLatest(opts.fitView);
  const sizeRef = useLatest(opts.size);
  const markersRef = useLatest(opts.markers);

  // The main canvas's camera, which is what the minimap's actions move. Samples arriving before the host
  // re-renders compound off the last view written; the next commit hands the camera back to the prop.
  const written = useRef<View | null>(null);
  useLayoutEffect(() => { written.current = null; });
  const rootView = useMemo<ViewApi>(() => ({
    get: () => written.current ?? mainViewRef.current,
    set: (v) => {
      written.current = v;
      onMainViewChangeRef.current(v);
    },
    hostSize: () => mainViewDimsRef.current,
  }), [mainViewRef, onMainViewChangeRef, mainViewDimsRef]);
  useDepSource('rootView', () => rootView);

  // The minimap's camera follows the scene, so a write to it is dropped, as one to a derived `<CanvasView>` camera is.
  const camera = useMemo<ViewApi>(() => ({
    get: () => fitViewRef.current,
    set: () => {},
    hostSize: () => sizeRef.current,
  }), [fitViewRef, sizeRef]);
  useDepSource('view', () => camera);

  const actions = useActionsRegistry();
  useEffect(() => {
    if (!actions) return;
    const off = [actions.register(createMinimapCenterAction()), actions.register(createMinimapPanAction()),
      ...(MARKER_DRAG.actions ?? []).map((a) => actions.register(a))];
    return () => { for (const u of off) u(); };
  }, [actions]);

  const zoomOn = zoom !== false;
  const zoomRef = useLatest(zoom);
  useEffect(() => {
    if (!actions || !zoomOn) return;
    const clamp = () => {
      const z = zoomRef.current;
      return typeof z === 'object' ? z : undefined;
    };
    const off = [actions.register(createMinimapZoomAction(clamp)), actions.register(createMinimapTouchZoomAction(clamp))];
    return () => { for (const u of off) u(); };
  }, [actions, zoomOn, zoomRef]);

  /** Client point → the minimap's drawing space, `size`, which a CSS rule can stretch the element away from.
   *  Null while a transform flattens the minimap. */
  const clientToLocal = useCallback((cx: number, cy: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: cx, y: cy };
    const box = contentBoxOf(canvas);
    const at = clientToCanvasRect(box, cx, cy);
    if (!at) return null;
    const [x, y] = at;
    const { width, height } = sizeRef.current;
    return {
      x: box.width > 0 && width > 0 ? x * (width / box.width) : x,
      y: box.height > 0 && height > 0 ? y * (height / box.height) : y,
    };
  }, [canvasRef, sizeRef]);

  /** Client point → world, through the fit camera. */
  const clientToWorld = useCallback((cx: number, cy: number) => {
    const at = clientToLocal(cx, cy);
    return at && viewScreenToWorld(fitViewRef.current, at);
  }, [clientToLocal, fitViewRef]);

  const affordanceAt = useCallback((at: { x: number; y: number }) => {
    const grab = detachedMarkerAt(markersRef.current, fitViewRef.current, sizeRef.current, at, () => markersRef.current);
    return grab && viewMarkerAffordance(grab);
  }, [markersRef, fitViewRef, sizeRef]);

  useGestureDispatcher({
    canvasRef: canvasRef,
    actions: actions!,
    entriesById: zoomOn ? PAN_ZOOM_TOOLS : PAN_TOOLS,
    clientToWorld,
    clientToLocal,
    affordanceAt,
    keyboard: false,
    channels: zoomOn ? PAN_ZOOM_CHANNELS : PAN_CHANNELS,
  });

  return clientToWorld;
}
