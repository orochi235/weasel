import { useCallback, useImperativeHandle, useRef } from 'react';
import type React from 'react';
import type { View } from 'core/viewport/view';
import type { Dims } from 'core/layers/render';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import type { CanvasElements } from './useCanvasElements';
import type { HitTestExtrasIn } from '../layers/useExtraLayers';
import type { SurfaceFrame } from '../subviews/useViewRegistrySurface';
import type { WorkerCanvasHandle } from '../renderWorker/stack/WorkerSceneView';

/** How the handle reads the ids of the canvas's last frame; the paint publishes them. */
export type IdReaders = Pick<CanvasExtensionApi, 'readIds' | 'readIdsSync'>;

const NO_READERS: IdReaders = { readIds: () => Promise.resolve(null), readIdsSync: () => null };

/** The handle's members the canvas builds elsewhere. */
export type CanvasHandleApi = Omit<
  CanvasExtensionApi,
  'element' | 'surface' | 'getSurfaceRect' | 'hitTestExtras' | 'ingest' | 'addView' | 'pickAt' | 'readIds' | 'readIdsSync'
  | 'worker'
> & { hitTestExtrasIn: HitTestExtrasIn };

/** A worker-mode canvas's id reads and handle, which the stack answers. */
export interface CanvasHandleWorker {
  readIds: CanvasExtensionApi['readIds'];
  handle: WorkerCanvasHandle;
}

/** The elements the handle names, as of this render. */
export interface CanvasHandleTarget
  extends Pick<CanvasElements, 'canvasRef' | 'ownCanvasRef' | 'detached' | 'paintRectRef'> {
  inputElement: HTMLElement | null | undefined;
  paintCanvas: HTMLCanvasElement | null | undefined;
}

/** The bare canvas's imperative handle. Its own-frame members answer against `frame`.
 *  Returns where the paint publishes the handle's `readIds`, which needs its last frame. */
export function useCanvasHandle(
  ref: React.ForwardedRef<CanvasExtensionApi>,
  target: CanvasHandleTarget,
  frame: SurfaceFrame,
  api: CanvasHandleApi,
  worker: CanvasHandleWorker | null = null,
): { current: IdReaders } {
  const { canvasRef, ownCanvasRef, detached, paintRectRef, inputElement, paintCanvas } = target;
  const { viewRef, dimsRef, helpersRef } = frame;
  const {
    hitTestExtrasIn, clientToWorld, requestRedraw, subscribeFrame, subscribeBeforePaint,
    subscribeResume, registerLayer, isLayerPainted, getView, setView, subscribeView,
    getPaintedVersion, paintedCursor, cursorSink, getDebug, canvasKey,
  } = api;
  const readIdsRef = useRef<IdReaders>(NO_READERS);
  const hasArea = useCallback(() => {
    const { width, height } = dimsRef.current;
    return width > 0 && height > 0;
  }, [dimsRef]);
  const readIds = useCallback<CanvasExtensionApi['readIds']>((rect, options) => {
    if (!hasArea()) return Promise.resolve(null);
    return worker ? worker.readIds(rect, options) : readIdsRef.current.readIds(rect, options);
  }, [worker, hasArea]);
  const readIdsSync = useCallback<CanvasExtensionApi['readIdsSync']>(
    (rect, options) => (worker || !hasArea() ? null : readIdsRef.current.readIdsSync(rect, options)), [worker, hasArea]);
  const pickAt = useCallback<CanvasExtensionApi['pickAt']>(
    async (x, y, options) => {
      const ids = await readIds({ x, y, width: 0, height: 0 }, options);
      return ids ? (ids.data[0] ?? 0) : null;
    }, [readIds]);

  const hitTestExtras = useCallback((worldX: number, worldY: number, at?: { view: View; dims: Dims }) => (
    hitTestExtrasIn(worldX, worldY, at?.view ?? viewRef.current, at?.dims ?? dimsRef.current, helpersRef.current)
  ), [hitTestExtrasIn, dimsRef, viewRef, helpersRef]);

  const getSurfaceRect = useCallback(() => {
    const origin = paintRectRef.current;
    const { width: w, height: h } = dimsRef.current;
    return { x: origin?.x ?? 0, y: origin?.y ?? 0, width: w, height: h };
  }, [dimsRef, paintRectRef]);

  useImperativeHandle(ref, () => ({
    // Named rather than read off `canvasRef` so the handle rebuilds when a
    // detached surface's input element arrives, which is a render later.
    element: detached ? inputElement ?? null : canvasRef.current,
    surface: detached ? paintCanvas ?? null : ownCanvasRef.current,
    getSurfaceRect,
    clientToWorld,
    requestRedraw,
    subscribeFrame,
    subscribeBeforePaint,
    subscribeResume,
    registerLayer,
    isLayerPainted,
    hitTestExtras,
    getView,
    setView,
    subscribeView,
    getPaintedVersion,
    paintedCursor,
    cursorSink,
    getDebug,
    canvasKey,
    pickAt,
    readIds,
    readIdsSync,
    worker: worker?.handle ?? null,
  }), [worker, canvasRef, ownCanvasRef, detached, inputElement, paintCanvas,
       getSurfaceRect, clientToWorld, requestRedraw, subscribeFrame, subscribeBeforePaint, subscribeResume,
       registerLayer, isLayerPainted,
       hitTestExtras, getView, setView, subscribeView, getPaintedVersion,
       paintedCursor, cursorSink, getDebug, canvasKey, pickAt, readIds, readIdsSync]);
  return readIdsRef;
}
