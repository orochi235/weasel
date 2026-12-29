import { useCallback, useEffect, useInsertionEffect, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import { viewToMat3 } from '@weasel-js/renderer';
import type { IdReaders } from './useCanvasHandle';
import type { View } from 'core/viewport/view';
import {
  DEFAULT_LAYER_RETAIN, drawLayers, type LayerCommandCache, type LayerRetainPolicy, type RenderLayer,
} from 'core/layers/render';
import type { CanvasDebugSink } from '../debug/types';
import { beginDebugFrame } from '../debug/useDebugSink';
import type { TimedRun } from '../debug/frameStats';
import { resolveDpr, type CanvasRendererLease } from './canvasRenderer';
import type { CanvasProps } from './canvasProps';
import type { CanvasElements } from './useCanvasElements';
import { NO_LAYER_VISIBILITY, type LayerGate } from './useExtraLayers';
import { ViewSnap } from './viewSnap';
import type { WorkerStack } from './renderWorker/useWorkerStack';
import type { CanvasWorkerSurface } from './renderWorker/workerStack';
import { onDemand } from './onDemand';
import { useIdReaders, type IdFrame } from './useIdReaders';
import { frameTileHost } from './tileHosts';
import { idReadHelpers, idReadLayers } from './idReadFrame';
import type { FrameLoop } from './useFrameLoop';

/** What a frame's paint reads that a React render owns. */
export interface PaintInputs extends Pick<CanvasProps<unknown>, 'dpr' | 'layerGroups' | 'shaders' | 'flattenTolerance' | 'imageMinification' | 'retain' | 'tileBudget'> {
  layers: RenderLayer<unknown>[];
  width: number;
  height: number;
  debugSink: CanvasDebugSink | null;
  frameStats: boolean;
}

/** What a frame's paint reads that changes outside a render. */
export interface PaintFrame {
  inputsRef: { readonly current: PaintInputs };
  viewRef: { readonly current: View };
  gateRef: { readonly current: LayerGate };
  helpersRef: { readonly current: unknown };
}

/**
 * Which content version the last paint showed, `0` before the first. `markPainted` records the
 * current one, read from `contentVersion`'s latest committed value, or `1` without one.
 */
export function usePaintedVersion(contentVersion: (() => number) | undefined): {
  getPaintedVersion: () => number;
  markPainted: () => void;
} {
  const contentVersionRef = useLatest(contentVersion);
  const paintedVersionRef = useRef(0);
  const getPaintedVersion = useCallback(() => paintedVersionRef.current, []);
  const markPainted = useCallback(() => {
    paintedVersionRef.current = contentVersionRef.current?.() ?? 1;
  }, [contentVersionRef]);
  return { getPaintedVersion, markPainted };
}

function retainPolicy(retain: PaintInputs['retain']): LayerRetainPolicy | false {
  if (retain === false) return false;
  const { minCommands, minCommandsWithEffects } = retain ?? {};
  if (minCommands === undefined && minCommandsWithEffects === undefined) return DEFAULT_LAYER_RETAIN;
  return { minCommands: minCommands ?? DEFAULT_LAYER_RETAIN.minCommands, minCommandsWithEffects };
}

/** What a worker-mode paint hands its frame to: `useWorkerStack`'s, with the owner's half. */
export interface PaintStack {
  paint: WorkerStack['paint'];
  paints: (id: string) => boolean;
  inputs: CanvasWorkerSurface['inputs'];
}
const NO_STACK = { current: null };

/**
 * Publish the canvas's paint into `paintRef`, which the frame loop calls. The paint binds the
 * leased renderer to whichever canvas pixels go to and draws the layer stack through the
 * current view. The layer command cache lives as long as the canvas.
 */
export function useCanvasPaint(
  paintRef: { current: () => boolean },
  lease: CanvasRendererLease,
  target: Pick<CanvasElements, 'paintTargetRef' | 'ownCanvasRef' | 'paintRectRef' | 'detached' | 'canvasRef'>,
  frame: PaintFrame,
  markPainted: () => void,
  /** The frame loop's: `repaint` for a frame the paint owes itself, and an id read's way to bring the frame up to
   *  date first. */
  loop: Pick<FrameLoop, 'repaint' | 'paintNow' | 'contentPending'>,
  readIdsRef: { current: IdReaders },
  /** In worker mode, the stack the frame is cut across. */
  stackRef: { readonly current: PaintStack | null } = NO_STACK,
): void {
  const { paintTargetRef, ownCanvasRef, paintRectRef, detached, canvasRef } = target;
  const { repaint } = loop;
  const { inputsRef, viewRef, gateRef, helpersRef } = frame;
  const layerCacheRef = useRef<LayerCommandCache>(new Map());
  const snapRef = useRef(new ViewSnap());
  const lastFrameRef = useRef<IdFrame | null>(null);

  const paint = useCallback((): boolean => {
    const c = paintTargetRef.current ?? ownCanvasRef.current;
    if (!c) return false;
    // A detached canvas renders nothing until its input element is there (`paintInto`); the commit that supplies
    // it asks for a frame, and the surface stays dirty until then.
    if (detached && canvasRef.current === null) return false;
    const rect = paintRectRef.current;
    const {
      layers: paintLayers, width: w, height: h, debugSink: sink, frameStats: timed,
      dpr: dprIn,
      flattenTolerance: paintFlattenTolerance,
      layerGroups: groups, shaders: paintShaders, retain, imageMinification, tileBudget,
    } = inputsRef.current;
    if (w === 0 || h === 0) {
      lastFrameRef.current = null;
      return false;
    }

    const { layerVisibility: vis, layerOrder: order } = gateRef.current;
    const debugFrame = beginDebugFrame(sink, timed, paintLayers, vis ?? NO_LAYER_VISIBILITY, order, { width: w, height: h });
    try {
      const renderer = lease.bind(c, { width: w, height: h, dpr: dprIn }, {
        tile: rect,
        flattenTolerance: paintFlattenTolerance,
        retainBudget: retain ? retain.budget : undefined,
        imageMinification,
        shaders: paintShaders,
      });
      // No WebGL2 (jsdom), or a context that is lost for now: nothing to paint.
      if (!renderer) return false;

      const dpr = resolveDpr(dprIn);
      // The renderer's own device pixels to the CSS pixel, from its rounded buffer width.
      const view = snapRef.current.draw(viewRef.current, Math.round(w * dpr) / w, retain !== false && retain?.whole !== false);
      const stack = stackRef.current;
      if (stack) {
        const timedRuns: TimedRun[] | undefined = debugFrame?.time() ? [] : undefined;
        stack.paint({
          layers: paintLayers, helpers: helpersRef.current, visibility: vis ?? NO_LAYER_VISIBILITY, order, view,
          dims: { width: w, height: h, dpr }, cache: layerCacheRef.current, groups, retain: retainPolicy(retain),
          options: { flattenTolerance: paintFlattenTolerance, imageMinification, shaders: paintShaders },
          paints: stack.paints, inputs: stack.inputs(), timed: timedRuns, tileBudget,
        }, renderer);
        const stats = renderer.lastFrameStats();
        if (timedRuns) debugFrame?.end(timedRuns);
        markPainted();
        if (snapRef.current.owesFrame(stats.retained.declined)) repaint();
        return true;
      }
      const spans = debugFrame?.time();
      const tiles = frameTileHost(renderer, paintLayers, tileBudget);
      const helpers = helpersRef.current;
      const dims = { width: w, height: h, dpr };
      const commands = drawLayers(
        paintLayers,
        helpers,
        vis ?? NO_LAYER_VISIBILITY,
        order,
        view,
        dims,
        layerCacheRef.current,
        undefined,
        groups,
        spans,
        retainPolicy(retain),
        tiles,
      );
      renderer.render(commands, viewToMat3(view), spans ? { spans } : undefined);
      if (tiles?.owesFrame()) repaint();
      if (tiles) {
        // Built on the first id read rather than at every paint, so a fully tiled frame walks no scene; the read
        // brings the frame up to date first (`useIdReaders`), so this frame's inputs are still the ones painted.
        let built = false;
        const build = onDemand(() => {
          built = true;
          return drawLayers(idReadLayers(paintLayers), idReadHelpers(helpers), vis ?? NO_LAYER_VISIBILITY, order, view, dims, undefined, undefined, groups);
        });
        lastFrameRef.current = { renderer, view, commands: build, built: () => built };
      } else {
        lastFrameRef.current = { renderer, view, commands: () => commands, built: () => true };
      }
      const stats = renderer.lastFrameStats();
      if (spans) debugFrame?.end([{ spans, render: stats }]);
      markPainted();
      if (snapRef.current.owesFrame(stats.retained.declined)) repaint();
      return true;
    } finally {
      debugFrame?.close();
    }
  }, [gateRef, helpersRef, inputsRef, lease, markPainted, ownCanvasRef, paintRectRef, paintTargetRef, repaint, viewRef, stackRef, detached, canvasRef]);
  useInsertionEffect(() => {
    paintRef.current = paint;
  });

  useEffect(() => {
    const layerCache = layerCacheRef.current;
    return () => {
      layerCache.clear();
      lastFrameRef.current = null;
    };
  }, []);

  useIdReaders(lastFrameRef, readIdsRef, loop);
}
