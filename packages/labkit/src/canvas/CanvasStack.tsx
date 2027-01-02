import type { SurfaceContribution } from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import { createEmitter } from '@weasel-js/registry';
import type { Yoke } from '@weasel-js/routing/react';
import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { Point, ViewTransform2D } from '../instrument/types';
import { LensRegionsContext, useLensRegion } from '../loupe/regions/lensRegionContext';
import { createStackSource } from '../loupe/sources/stackSource';
import { useFrameSchedule } from '../loupe/sources/useFrameSchedule';
import { normalize2DView } from '../state/view';
import { CameraInput, CameraScope, useCameraView, useCameraViewId } from './CameraInput';
import {
  CanvasStackContext,
  type CanvasStackContextValue,
  type CanvasStackSurface,
} from './CanvasStackContext';
import { type CameraGestures, resolveGestures, touchMode } from './cameraGestures';
import { CameraProvider } from './cameraScope';
import { LinkedCursor } from './LinkedCursor';
import { useMeasuredBox, useReportSize } from './measuredBox';
import { type CanvasLayerDescriptor, useLayerScheduler } from './useLayerScheduler';
import { resolveFrame, type ViewportSize, type WorldFrame, type WorldSpec } from './worldSpec';

export { backingDensity } from './measuredBox';

/** Props for `<CanvasStack>`. */
export interface CanvasStackProps {
  layers: CanvasLayerDescriptor[];
  view: ViewTransform2D;
  onViewChange: (v: ViewTransform2D) => void;
  /** The instrument's coordinate system. Omitted, world (0,0) sits at the
   *  element's top-left with y running down. */
  worldSpec?: WorldSpec;
  minZoom?: number;
  maxZoom?: number;
  width?: number | string;
  height?: number | string;
  className?: string;
  /** Fired whenever the stack is measured, so a consumer can place a view that
   *  only makes sense in terms of the viewport. */
  onResize?: (size: ViewportSize) => void;
  onHitTest?: (worldPos: Point) => void;
  children?: ReactNode;
  /** A yoke to join, from `useYoke()`: cameras on one yoke share their tool
   *  and gesture in flight. Omitted, this one keeps its own. */
  yoke?: Yoke;
  /** Which gestures the camera takes; the rest reach the page. Omitted, all
   *  but `home`. */
  gestures?: CameraGestures;
  /** Returns the camera to where it opened; what the `home` gesture runs. */
  onHome?: () => void;
  /** Frames after each of which every `timed` layer repaints — a trial clock's. */
  ticks?: (fn: () => void) => () => void;
  /** As `<CameraInput contributions>`: weasel contributions whose input the camera routes. */
  contributions?: readonly SurfaceContribution[];
}

/** `spec` resolved against `size`, each kept while its numbers are: an inline
 *  `worldSpec` is a new object every render, and a new frame marks every layer dirty. */
function useWorldFrame(spec: WorldSpec | undefined, size: ViewportSize) {
  const given = spec !== undefined;
  const origin = spec?.origin;
  const hasOrigin = origin !== undefined;
  const ox = origin?.x;
  const oy = origin?.y;
  const yAxis = spec?.yAxis;
  const stable = useMemo(() => {
    if (!given) return undefined;
    const out: WorldSpec = {};
    if (hasOrigin) out.origin = { x: ox as number, y: oy as number };
    if (yAxis !== undefined) out.yAxis = yAxis;
    return out;
  }, [given, hasOrigin, ox, oy, yAxis]);
  const { width, height } = size;
  const frame = useMemo(() => resolveFrame(stable, { width, height }), [stable, width, height]);
  return { spec: stable, frame };
}

/** Declares the stack as a lens region while a lab's regions are around it: a Live lens re-runs its layers, a Pixels
 *  lens enlarges what it presented. */
function useStackRegion(
  element: RefObject<HTMLElement | null>,
  value: CanvasStackContextValue,
): void {
  const regions = useContext(LensRegionsContext);
  const onFrame = useFrameSchedule(element);
  const latest = useLatest(value);
  const sources = useMemo(() => {
    if (!regions) return null;
    const stack = () => latest.current;
    return {
      live: createStackSource<unknown>({ onFrame, stack, mode: 'vector' }),
      pixels: createStackSource<unknown>({ onFrame, stack, mode: 'pixel' }),
    };
  }, [regions, onFrame, latest]);
  useLensRegion(element, sources);
}

/** Paints the stack's layers and publishes its surface to its children and the lab's lens regions. */
function useStackSurface({
  layers,
  view,
  frame,
  canvases,
  size,
  element,
  ticks,
  worldSpec,
  touch,
}: Omit<CanvasStackSurface, 'paints' | 'layers'> & {
  layers: CanvasLayerDescriptor[];
  view: ViewTransform2D;
  frame: WorldFrame;
  canvases: RefObject<Map<string, HTMLCanvasElement>>;
  touch: CanvasStackContextValue['touch'];
}): CanvasStackContextValue {
  const [paints] = useState(() => createEmitter());
  useLayerScheduler({
    layers,
    view,
    frame,
    canvasRefs: canvases,
    size,
    host: element,
    ticks,
    onPaint: paints.emit,
  });
  const value = useMemo(
    () => ({
      view,
      frame,
      surface: { element, size, canvases, layers, worldSpec, ticks, paints: paints.subscribe },
      touch,
    }),
    [view, frame, element, size, canvases, layers, worldSpec, ticks, paints, touch],
  );
  useStackRegion(element, value);
  return value;
}

/** Stacks one `<canvas>` per layer and drives them from a shared view, so a
 *  layer that changes rarely is not redrawn with one that changes every frame.
 *  Handles sizing and device pixel ratio; pan and zoom route through weasel's
 *  gesture dispatcher (`<CameraInput>`). Its canvases are as sharp as the
 *  transforms around it magnify them: a `<Stage>` it sits in says when it
 *  zooms, and a page that changes any other ancestor transform says so with a
 *  window `resize` event. */
export function CanvasStack({
  layers,
  view: viewProp,
  onViewChange,
  worldSpec,
  minZoom,
  maxZoom,
  width = '100%',
  height = '100%',
  className,
  onResize,
  onHitTest,
  children,
  yoke,
  ticks,
  gestures,
  onHome,
  contributions,
}: CanvasStackProps) {
  // Keyed on its numbers: a caller handing over an equal view in a new object
  // must not mark every layer dirty.
  const { zoom, pan } = normalize2DView(viewProp);
  const view = useMemo(() => ({ zoom, pan: { x: pan.x, y: pan.y } }), [zoom, pan.x, pan.y]);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasMap = useRef<Map<string, HTMLCanvasElement>>(new Map());
  const size = useMeasuredBox(containerRef);

  const setCanvasRef = (id: string, el: HTMLCanvasElement | null): void => {
    if (el) canvasMap.current.set(id, el);
    else canvasMap.current.delete(id);
  };

  useReportSize(size, onResize);

  const { spec, frame } = useWorldFrame(worldSpec, size);

  const camera = useCameraView({
    view: viewProp,
    onViewChange,
    frame,
    hostRef: containerRef,
    minZoom,
    maxZoom,
  });
  const viewId = useCameraViewId();
  const cameraCtx = useMemo(
    () => ({ view: camera, frame, element: () => containerRef.current, viewId }),
    [camera, frame, viewId],
  );
  const touch = touchMode(resolveGestures(gestures));
  const ctxValue = useStackSurface({
    touch,
    layers,
    view,
    frame,
    canvases: canvasMap,
    size,
    element: containerRef,
    ticks,
    worldSpec: spec,
  });

  const containerStyle: CSSProperties = { width, height };
  const canvasPx = {
    width: Math.max(0, Math.round(size.width * size.dpr)),
    height: Math.max(0, Math.round(size.height * size.dpr)),
  };
  const canvasCss: CSSProperties = {
    width: size.width,
    height: size.height,
  };

  return (
    <CameraScope yoke={yoke} own>
      <CameraProvider value={cameraCtx}>
        <CanvasStackContext.Provider value={ctxValue}>
          <CameraInput
            hostRef={containerRef}
            camera={camera}
            frame={frame}
            onTap={onHitTest}
            gestures={gestures}
            onHome={onHome}
            contributions={contributions}
            viewId={viewId}
          />
          <div
            ref={containerRef}
            className={className ? `lk-canvas-stack ${className}` : 'lk-canvas-stack'}
            style={containerStyle}
          >
            {/* The touch policy sits on the layers, not the host, so it does not reach the overlay's controls. */}
            <div className="lk-canvas-stack__layers" data-lk-touch={touch}>
              {layers.map((layer) => (
                <canvas
                  key={layer.id}
                  ref={(el) => setCanvasRef(layer.id, el)}
                  className="lk-canvas-stack__canvas"
                  width={canvasPx.width}
                  height={canvasPx.height}
                  style={{ ...canvasCss, display: layer.visible ? 'block' : 'none' }}
                />
              ))}
            </div>
            <LinkedCursor />
            <div className="lk-canvas-stack__overlay">{children}</div>
          </div>
        </CanvasStackContext.Provider>
      </CameraProvider>
    </CameraScope>
  );
}
