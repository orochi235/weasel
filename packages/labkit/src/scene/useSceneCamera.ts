import {
  DEFAULT_MAX_ZOOM,
  DEFAULT_MIN_ZOOM,
  type SceneCanvasApi,
  type SceneCanvasViewport,
  useLatest,
  type View,
} from '@weasel-js/core';
import { type RefObject, useMemo } from 'react';
import type { CameraView } from '../canvas/CameraInput';
import { usePublishCamera } from '../canvas/cameraRegistry';
import { clampZoomAbout } from '../canvas/cameraView';
import { hostBox } from '../canvas/hostBox';

const HOME: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/**
 * A scene canvas's own view as the trial's camera, published so the lab's
 * zoom controls drive it. The canvas keeps its view, so the camera reads it
 * live and says when it changes. `zoom` is the canvas's `viewport.zoom`: the
 * lab's zoom keeps to its range and its axis, as the canvas's own zoom does, and
 * with `false` only pans.
 */
export function useSceneCamera(
  api: RefObject<SceneCanvasApi | null>,
  host: RefObject<HTMLElement | null>,
  zoom?: SceneCanvasViewport['zoom'],
): void {
  const options = useLatest(zoom);
  const camera = useMemo<CameraView>(() => {
    const get = (): View => api.current?.getView() ?? HOME;
    const limits = (): ZoomLimits => {
      const o = typeof options.current === 'object' ? options.current : {};
      return {
        min: o.min ?? DEFAULT_MIN_ZOOM,
        max: o.max ?? DEFAULT_MAX_ZOOM,
        axis: options.current === false ? 'none' : (o.axis ?? 'both'),
      };
    };
    const zoomOf = (view: View): number =>
      Math.abs(limits().axis === 'y' ? view.scale.y : view.scale.x);
    return {
      get,
      set: (next) => api.current?.setView(zoomedTo(get(), next, limits())),
      hostSize: () => {
        const box = hostBox(host.current);
        return box ? { width: box.width, height: box.height } : null;
      },
      zoomRange: () => {
        const { min, max, axis } = limits();
        const held = zoomOf(get());
        return axis === 'none' ? { min: held, max: held } : { min, max };
      },
      zoomOf: () => {
        const view = api.current?.getView();
        return view ? zoomOf(view) : null;
      },
      subscribe: (fn) => api.current?.subscribeView(() => fn()) ?? (() => {}),
    };
  }, [api, host, options]);
  usePublishCamera(camera);
}

/** What the lab's zoom may do to a scene canvas: the range it keeps to, and the axes it scales. */
interface ZoomLimits {
  min: number;
  max: number;
  axis: 'both' | 'x' | 'y' | 'none';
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
