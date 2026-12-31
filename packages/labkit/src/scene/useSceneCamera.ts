import {
  DEFAULT_MAX_ZOOM,
  DEFAULT_MIN_ZOOM,
  type SceneCanvasApi,
  type SceneCanvasViewport,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { useLatest } from '@weasel-js/react';
import { type RefObject, useMemo } from 'react';
import type { CameraView, ZoomRange } from '../canvas/CameraInput';
import { useRangeChanges } from '../canvas/cameraRange';
import { usePublishCamera } from '../canvas/cameraRegistry';
import { clampZoomAbout } from '../canvas/cameraView';
import { hostBox } from '../canvas/hostBox';

const HOME: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/**
 * A scene canvas's own view as the trial's camera, published so the lab's
 * zoom controls drive it. The canvas keeps its view, so the camera reads it
 * live and says when it changes. `zoom` is the canvas's `viewport.zoom`: the
 * lab's zoom keeps to its range and its axis, as the canvas's own zoom does, and
 * with `false` only pans. `fixed` is a canvas whose view is controlled with nothing to hear a change, which ignores
 * every write: the lab's zoom then holds the zoom it is at and moves nothing.
 */
export function useSceneCamera(
  api: RefObject<SceneCanvasApi | null>,
  host: RefObject<HTMLElement | null>,
  zoom?: SceneCanvasViewport['zoom'],
  fixed = false,
): void {
  const options = useLatest({ zoom, fixed });
  // The lab's zoom reads along the axis the canvas zooms, so moving it moves the reading; a fixed canvas zooms none.
  const rangeChanges = useRangeChanges(
    () => rangeNow(api, options),
    () => axisNow(options),
  );
  const camera = useMemo<CameraView>(() => {
    const get = (): View => api.current?.getView() ?? HOME;
    const limits = (): ZoomLimits => limitsOf(options.current);
    const zoomOf = (view: View): number => zoomAlong(view, limits());
    return {
      get,
      set: (next) => {
        const now = limits();
        if (!now.fixed) api.current?.setView(zoomedTo(get(), next, now));
      },
      hostSize: () => {
        const box = hostBox(host.current);
        return box ? { width: box.width, height: box.height } : null;
      },
      zoomRange: () => rangeNow(api, options),
      zoomOf: () => {
        const view = api.current?.getView();
        return view ? zoomOf(view) : null;
      },
      // The view's changes, and the range's as `zoom` moves.
      subscribe: (fn) => {
        const offView = api.current?.subscribeView(() => fn());
        const offRange = rangeChanges.subscribe(fn);
        return () => {
          offView?.();
          offRange();
        };
      },
    };
  }, [api, host, options, rangeChanges]);
  usePublishCamera(camera);
}

/** What the lab's zoom may do to a scene canvas: the range it keeps to, and the axes it scales. */
interface ZoomLimits {
  min: number;
  max: number;
  axis: 'both' | 'x' | 'y' | 'none';
  /** The canvas ignores every write. */
  fixed: boolean;
}

/** What the lab's zoom passes to a scene canvas. */
interface CameraOptions {
  zoom: SceneCanvasViewport['zoom'];
  fixed: boolean;
}

function limitsOf({ zoom, fixed }: CameraOptions): ZoomLimits {
  const o = typeof zoom === 'object' ? zoom : {};
  return {
    min: o.min ?? DEFAULT_MIN_ZOOM,
    max: o.max ?? DEFAULT_MAX_ZOOM,
    axis: zoom === false || fixed ? 'none' : (o.axis ?? 'both'),
    fixed,
  };
}

/** The zoom `view` reads as along the axis the limits scale. */
function zoomAlong(view: View, { axis }: ZoomLimits): number {
  return Math.abs(axis === 'y' ? view.scale.y : view.scale.x);
}

/** The range the lab's zoom keeps to on `view`: a canvas that does not zoom holds the zoom it is at. */
function rangeOf(view: View, limits: ZoomLimits): ZoomRange {
  const held = zoomAlong(view, limits);
  return limits.axis === 'none' ? { min: held, max: held } : { min: limits.min, max: limits.max };
}

/** The range as the canvas and its `zoom` stand now. */
function rangeNow(
  api: RefObject<SceneCanvasApi | null>,
  options: { readonly current: CameraOptions },
): ZoomRange {
  return rangeOf(api.current?.getView() ?? HOME, limitsOf(options.current));
}

/** The axis the lab's zoom reads along as the canvas and its `zoom` stand now. */
function axisNow(options: { readonly current: CameraOptions }): ZoomLimits['axis'] {
  return limitsOf(options.current).axis;
}

/** The view a canvas on `prev` takes when the lab proposes `next`: an axis the canvas does not zoom stays as it was
 *  where `next` rescales it, the others keep to [`min`, `max`], and a pan passes through. */
function zoomedTo(prev: View, next: View, { min, max, axis }: ZoomLimits): View {
  const holds = (on: 'x' | 'y') =>
    axis !== 'both' && axis !== on && next.scale[on] !== prev.scale[on];
  const x = holds('x') ? prev : next;
  const y = holds('y') ? prev : next;
  const held: View = { ...next, x: x.x, y: y.y, scale: { x: x.scale.x, y: y.scale.y } };
  return clampZoomAbout(prev, held, min, max);
}
