import { clamp01 } from '@weasel-js/geom';
import { lerpColorArray, type ColorSpace } from '@weasel-js/paint';

/**
 * Color interpolator: receives two flat RGBA float arrays (values in
 * 0..1, the renderer's color space — same shape as
 * `stroke.vertexColors`) and a normalized progress `t` in 0..1.
 * Returns the same-length blended array, also in 0..1 floats. Override
 * the default per-channel lerp via `TweenVertexColorsOptions.interpolate`
 * when a custom color-space or shaping is needed.
 *
 * Every helper calls it with complete arrays, so an anchor's position in
 * them is its index: `tweenVertexColors` with `from` and `to`;
 * `staggerVertexColors` with `from` and `to` once per distinct progress
 * in a frame, each anchor taking its own four numbers from the answer at
 * its progress; `cycleVertexColors` with the base rotated to the current
 * phase and the same rotated one anchor further.
 *
 * An easing that overshoots (`easeOutBack`, an underdamped curve) reaches
 * a custom interpolator clamped to 0..1, so it may index a table sampled
 * over that range; the built-in lerp is given the overshoot and follows it.
 */
export type ColorInterpolate = (
  from: readonly number[],
  to: readonly number[],
  t: number,
) => number[];

/** The interpolator the options ask for: `interpolate` itself, with its progress held to 0..1 and
 *  its answer copied, so one that reuses its output array is safe to keep answers from; else a
 *  lerp in `interpolation`'s space, which follows an overshooting easing past either end. */
export function resolveInterpolator(
  opts: { interpolation?: ColorSpace; interpolate?: ColorInterpolate },
): ColorInterpolate {
  const custom = opts.interpolate;
  if (custom) return (a, b, t) => custom(a, b, clamp01(t)).slice();
  const space: ColorSpace = opts.interpolation ?? 'rgb';
  return (a, b, t) => lerpColorArray(a, b, t, space);
}
