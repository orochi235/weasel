import { viewScreenToWorld } from '@weasel-js/geom';
import { normalizeView, type View, type ZoomFactor, type ZoomBound } from './view';
import { clampZoom, DEFAULT_MIN_ZOOM, DEFAULT_MAX_ZOOM } from './zoomBounds';

/** Optional clamp bounds for `zoomAt`. Defaults: {@link DEFAULT_MIN_ZOOM} /
 *  {@link DEFAULT_MAX_ZOOM} (per axis). */
export interface ZoomClampOptions {
  min?: ZoomBound;
  max?: ZoomBound;
}

/** Bound the *magnitude* of `scale × factor`, keeping the direction of `scale`.
 *  `scale.y < 0` is how a `View` spells a y-up camera, so clamping the signed
 *  value would flip the axis, and so would reading the sign of a product a
 *  factor of 0 made `-0`. */
function clampScale(scale: number, factor: number, min: number, max: number): number {
  const magnitude = clampZoom(Math.abs(scale * factor), min, max);
  return scale < 0 ? -magnitude : magnitude;
}

/** A factor that is no magnitude, `NaN` or negative, zooms nothing: a negative one would turn the axis over. */
function zoomBy(factor: number): number {
  return factor >= 0 ? factor : 1;
}

/** Which axes a zoom scales. */
export type ZoomAxis = 'both' | 'x' | 'y';

/** `factor` held to one axis: the other axis's factor is 1, so `zoomAt` leaves
 *  its scale and its translation where they were, unless that scale is outside
 *  the clamp, which `zoomAt` brings it back inside. A zoom that promises to keep
 *  the other axis holds its result with {@link holdViewToAxis}. */
export function axisZoomFactor(factor: number, axis: ZoomAxis): ZoomFactor {
  if (axis === 'x') return { x: factor, y: 1 };
  if (axis === 'y') return { x: 1, y: factor };
  return factor;
}

/** `target` held to `axis`: the other axis keeps the scale and the translation it has in `from`, whatever moved it
 *  in `target` (a clamp, a reset). `'both'` gives `target` back. */
export function holdViewToAxis(target: View, from: View, axis: ZoomAxis): View {
  if (axis === 'x') return { x: target.x, y: from.y, scale: { x: target.scale.x, y: from.scale.y } };
  if (axis === 'y') return { x: from.x, y: target.y, scale: { x: from.scale.x, y: target.scale.y } };
  return target;
}

/** `clamp` widened, per axis and by magnitude, to take in the scale `from` already has: a view a fit left past a
 *  limit stays where it is under a zoom toward that limit, rises from there without a jump under a zoom away from
 *  it, and keeps its scale under a factor of 1. A zoom gesture passes this to {@link zoomAt}, measured from the view
 *  it starts from, so it never moves against its direction; `zoomAt` itself brings a view back into the clamp it is
 *  given. A scale that is no magnitude, 0 or not finite, widens nothing. */
export function widenZoomClamp(clamp: ZoomClampOptions | undefined, from: View): { min: { x: number; y: number }; max: { x: number; y: number } } {
  const bound = (b: ZoomBound | undefined, axis: 'x' | 'y', fallback: number) => (typeof b === 'number' ? b : b?.[axis] ?? fallback);
  const widen = (axis: 'x' | 'y') => {
    const min = bound(clamp?.min, axis, DEFAULT_MIN_ZOOM);
    const max = bound(clamp?.max, axis, DEFAULT_MAX_ZOOM);
    const scale = Math.abs(from.scale[axis]);
    return scale > 0 && Number.isFinite(scale) ? { min: Math.min(min, scale), max: Math.max(max, scale) } : { min, max };
  };
  const x = widen('x');
  const y = widen('y');
  return { min: { x: x.min, y: y.min }, max: { x: x.max, y: y.max } };
}

/**
 * Pure zoom primitive. Returns a new `View` whose `scale` is multiplied
 * by `factor` (per-axis, clamped) and whose translation is adjusted so
 * that the world point currently under `anchor` (screen coords relative
 * to the canvas top-left) stays under the same screen pixel after the
 * zoom — independently on each axis. Every axis of the result is inside the
 * clamp, a factor of 1 included, so a view given out of range comes back in.
 *
 * `factor: number` means "apply uniformly to both axes". `factor: {x, y}`
 * applies per-axis factors. Likewise for `opts.min` / `opts.max`.
 */
export function zoomAt(
  input: View,
  anchor: { x: number; y: number },
  factor: ZoomFactor,
  opts?: ZoomClampOptions,
): View {
  const view = normalizeView(input);
  const fx = zoomBy(typeof factor === 'number' ? factor : factor.x);
  const fy = zoomBy(typeof factor === 'number' ? factor : factor.y);
  const minX = typeof opts?.min === 'number' ? opts.min : opts?.min?.x ?? DEFAULT_MIN_ZOOM;
  const minY = typeof opts?.min === 'number' ? opts.min : opts?.min?.y ?? DEFAULT_MIN_ZOOM;
  const maxX = typeof opts?.max === 'number' ? opts.max : opts?.max?.x ?? DEFAULT_MAX_ZOOM;
  const maxY = typeof opts?.max === 'number' ? opts.max : opts?.max?.y ?? DEFAULT_MAX_ZOOM;

  const nextX = clampScale(view.scale.x, fx, minX, maxX);
  const nextY = clampScale(view.scale.y, fy, minY, maxY);

  // An axis whose scale does not change keeps its translation exactly, rather than one a round trip has rounded.
  const world = viewScreenToWorld(view, anchor);
  return {
    scale: { x: nextX, y: nextY },
    x: nextX === view.scale.x ? view.x : anchored(view.x, world.x - anchor.x / nextX),
    y: nextY === view.scale.y ? view.y : anchored(view.y, world.y - anchor.y / nextY),
  };
}

/** The translation that holds the anchor, or, when the anchor is not finite or the world point under it overflows,
 *  the one holding the canvas's own corner: what a zoom about `{ x: 0, y: 0 }` leaves. */
function anchored(corner: number, held: number): number {
  return Number.isFinite(held) ? held : corner;
}
