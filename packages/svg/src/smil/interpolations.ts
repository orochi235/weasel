/** What an imported clip's tracks name to go between values their numbers do not lerp to. */
import { lerp } from '@weasel-js/geom';
import { lerpPathData } from './smilPathData';
import type { SmilValue } from './smilValues';

/** `from` to `to` at `u`, RGBA in 0..1, premultiplied by alpha as CSS interpolates colors. An easing that overshoots leaves
 *  0..1 with it, which `mixRgba` would bring back into gamut by another color. Nothing lies between a color and the empty list, a paint that is none. */
function lerpColor(from: SmilValue, to: SmilValue, u: number): SmilValue {
  const [a, b] = [from as number[], to as number[]];
  if (a.length === 0 || b.length === 0) return u < 1 ? from : to;
  const alpha = lerp(a[3], b[3], u);
  return alpha > 0 ? [...[0, 1, 2].map((i) => lerp(a[i] * a[3], b[i] * b[3], u) / alpha), alpha] : [0, 0, 0, 0];
}

/** The interpolations a clip binder answers for an imported clip, by the name its tracks give them. */
export const INTERPOLATIONS = {
  'svg-path': (from: SmilValue, to: SmilValue, u: number): SmilValue => lerpPathData(from as string, to as string, u),
  'svg-color': lerpColor,
};
export type InterpolationName = keyof typeof INTERPOLATIONS;
