import { zoomAt, type View } from '@weasel-js/core';

/** A zoom command's scale limits. */
export interface ZoomLimits { min: number; max: number }

/**
 * `zoomAt` for a zoom command: the view zoomed by `factor` about `at`, held to `limits`, or the view unchanged when it
 * already stands at or past the limit in the direction asked for. Fit page may leave the view past a limit (a large
 * page in a small canvas fits below the minimum), and clamping it from there would zoom the other way: Zoom out
 * would enlarge the page.
 */
export function zoomWithin(view: View, at: { x: number; y: number }, factor: number, limits: ZoomLimits): View {
  const past = factor > 1 ? view.scale.x >= limits.max : factor < 1 && view.scale.x <= limits.min;
  return past ? view : zoomAt(view, at, factor, limits);
}
