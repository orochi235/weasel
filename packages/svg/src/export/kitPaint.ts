/** A kit paint and stroke as the `SvgPaint` and `SvgStroke` an element is written with. */
import { paintToLocalUnits } from '@weasel-js/renderer';
import { resolveStroke, type Paint, type Stroke } from '@weasel-js/paint';
import type { PoseLinear } from '@weasel-js/geom';
import type { Coverage } from '@weasel-js/registry';
import type { SvgPaint, SvgStroke } from '../types';

/** A leaf's box: where it is drawn, and the frame its box-relative paints
 *  resolve against. */
export interface SvgKitPose {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  /** Carried onto a text or image node. A path node has nowhere to hold it,
   *  so a path leaf's is baked into its geometry with its rotation. */
  transform?: PoseLinear;
}

/** A kit paint as an `SvgPaint`. `null` is `fill="none"`; a box-relative
 *  gradient or pattern is resolved into `box`, since the geometry it paints
 *  is written already placed there. */
export function svgPaintFromKit(fill: Paint | null, box: SvgKitPose): SvgPaint {
  if (fill === null) return { kind: 'none' };
  if (fill.kind === undefined || fill.kind === 'solid') {
    return { kind: 'solid', color: fill.color, ...(fill.opacity != null ? { opacity: fill.opacity } : {}) };
  }
  return { kind: 'gradient', paint: paintToLocalUnits(fill, box) };
}

/** Whether a stroke is wider than nothing, its width left out being 1. */
export function hasWidth(stroke: Stroke): boolean {
  const width = stroke.width ?? 1;
  return (typeof width === 'object' ? width.px : width) > 0;
}

/** What {@link svgStrokeFromKit} does with each field. `coverage.test.ts` holds it to this. */
export const KIT_STROKE_COVERAGE: Coverage<Stroke> = {
  paint: 'kept', width: 'kept', cap: 'kept', join: 'kept', dash: 'kept', dashOffset: 'kept', miterLimit: 'kept', align: 'kept', markerStart: 'kept', markerMid: 'kept',
  markerEnd: 'kept', vertexWidths: 'kept', nib: 'kept', varyingWidthJoinThreshold: 'kept', trim: 'kept',
  // An `SvgStroke` has none, and this has no one to tell: `sayVertexColors` does, of the data it is called with.
  vertexColors: { inert: 'reported by the walk that reads the node' },
};

/** A kit `Stroke` as an `SvgStroke` — the inverse of `strokeDataFromSvg`.
 *  One with no width draws nothing and is written as no stroke; one with no
 *  paint is written only where it carries a marker, as `stroke="none"`. */
export function svgStrokeFromKit(raw: Stroke | null | undefined, box: SvgKitPose): SvgStroke | undefined {
  const stroke = resolveStroke(raw);
  if (!stroke || !hasWidth(stroke)) return undefined;
  const width = stroke.width ?? 1;
  const opacity = stroke.paint?.opacity;
  return {
    paint: svgPaintFromKit(stroke.paint ?? null, box),
    width,
    ...(opacity != null ? { opacity } : {}),
    ...(stroke.cap !== undefined ? { cap: stroke.cap } : {}),
    ...(stroke.join !== undefined ? { join: stroke.join } : {}),
    ...(stroke.dash !== undefined ? { dash: stroke.dash } : {}),
    ...(stroke.dashOffset ? { dashOffset: stroke.dashOffset } : {}),
    ...(stroke.miterLimit !== undefined ? { miterLimit: stroke.miterLimit } : {}),
    ...(stroke.align !== undefined ? { align: stroke.align } : {}),
    ...(stroke.markerStart !== undefined ? { markerStart: stroke.markerStart } : {}),
    ...(stroke.markerMid !== undefined ? { markerMid: stroke.markerMid } : {}),
    ...(stroke.markerEnd !== undefined ? { markerEnd: stroke.markerEnd } : {}),
    ...(stroke.vertexWidths?.length ? { vertexWidths: stroke.vertexWidths } : {}),
    ...(stroke.nib ? { nib: stroke.nib } : {}),
    ...(stroke.varyingWidthJoinThreshold !== undefined ? { varyingWidthJoinThreshold: stroke.varyingWidthJoinThreshold } : {}),
    ...(stroke.trim !== undefined ? { trim: stroke.trim } : {}),
  };
}
