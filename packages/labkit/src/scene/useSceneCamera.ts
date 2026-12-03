import {
  axisZoomFactor,
  DEFAULT_MAX_ZOOM,
  DEFAULT_MIN_ZOOM,
  type SceneCanvasApi,
  type SceneCanvasViewport,
  useLatest,
  type View,
  zoomAt,
} from '@weasel-js/core';
import { type RefObject, useMemo } from 'react';
import type { CameraView } from '../canvas/CameraInput';
import { usePublishCamera } from '../canvas/cameraRegistry';
import { hostBox } from '../canvas/hostBox';

const HOME: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/**
 * A scene canvas's own view as the trial's camera, published so the lab's
 * zoom controls drive it. The canvas keeps its view, so the camera reads it
 * live and says when it changes. `zoom` is the canvas's `viewport.zoom`: the
 * lab's zoom keeps to its range and its axis, as the canvas's own zoom does.
 */
export function useSceneCamera(
  api: RefObject<SceneCanvasApi | null>,
  host: RefObject<HTMLElement | null>,
  zoom?: SceneCanvasViewport['zoom'],
): void {
  const options = useLatest(zoom);
  const camera = useMemo<CameraView>(() => {
    const get = (): View => api.current?.getView() ?? HOME;
    const limits = () => {
      const o = typeof options.current === 'object' ? options.current : {};
      return {
        min: o.min ?? DEFAULT_MIN_ZOOM,
        max: o.max ?? DEFAULT_MAX_ZOOM,
        axis: o.axis ?? 'both',
      };
    };
    return {
      get,
      set: (next) => api.current?.setView(zoomedTo(get(), next, limits())),
      hostSize: () => {
        const box = hostBox(host.current);
        return box ? { width: box.width, height: box.height } : null;
      },
      zoomRange: () => {
        const { min, max } = limits();
        return { min, max };
      },
      zoomOf: () => {
        const view = api.current?.getView();
        return view ? Math.abs(limits().axis === 'y' ? view.scale.y : view.scale.x) : null;
      },
      subscribe: (fn) => api.current?.subscribeView(() => fn()) ?? (() => {}),
    };
  }, [api, host, options]);
  usePublishCamera(camera);
}

/**
 * The lab's step from `prev` to `next`, a uniform zoom about a screen point, made as the canvas's own zoom makes
 * it: on `axis` only and inside [`min`, `max`]. A pan (no change of scale) passes through.
 */
function zoomedTo(
  prev: View,
  next: View,
  { min, max, axis }: { min: number; max: number; axis: 'both' | 'x' | 'y' },
): View {
  const on = axis === 'y' ? 'y' : 'x';
  const s0 = prev.scale[on];
  const s1 = next.scale[on];
  if (s0 === s1 || s0 === 0) return next;
  // The screen point both views agree on, per axis: p / s0 + v0 = p / s1 + v1.
  const anchor = (from: number, to: number, a: number, b: number) =>
    a === b ? 0 : (to - from) / (1 / a - 1 / b);
  const at = {
    x: anchor(prev.x, next.x, prev.scale.x, next.scale.x),
    y: anchor(prev.y, next.y, prev.scale.y, next.scale.y),
  };
  return zoomAt(prev, at, axisZoomFactor(s1 / s0, axis), { min, max });
}
