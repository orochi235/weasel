import type { MarkerRef, Stroke } from '@weasel-js/paint';
import type { ScreenSpace, StrokeMetric, StrokeSpaces } from './tessellate/metric';

/**
 * Where each part of `stroke` is built under a transform whose stroke metric is `metric` (`strokeMetricOf`): the
 * ribbon in screen space for a `{ px }` width; a head for a `{ px }` size, or with no size on a screen-sized ribbon,
 * since it then takes the stroke width; every other part in world. `pxPerUnit` gives the screen pixels per unit a
 * part of `px` pixels resolves at. Under a similarity, `metric` `null`, every part is in world.
 */
export function strokeSpacesOf(
  stroke: Pick<Stroke, 'width' | 'markerStart' | 'markerMid' | 'markerEnd'>,
  metric: StrokeMetric | null,
  pxPerUnit: (px: number) => number,
): StrokeSpaces {
  if (metric === null) return {};
  const screen = (px: number): ScreenSpace => ({ metric, pxPerUnit: pxPerUnit(px) });
  const ribbon = typeof stroke.width === 'object' ? screen(stroke.width.px) : undefined;
  const head = (ref: MarkerRef | undefined): ScreenSpace | undefined => {
    if (ref === undefined || typeof ref === 'string' || ref.size === undefined) return ribbon;
    return typeof ref.size === 'number' ? undefined : screen(ref.size.px);
  };
  return { ribbon, start: head(stroke.markerStart), mid: head(stroke.markerMid), end: head(stroke.markerEnd) };
}
