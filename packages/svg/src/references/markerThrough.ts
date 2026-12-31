/**
 * A marker taken through a transform baked into the line it is on. SVG draws a head in its element's user space, so
 * the transform moves the head too; the canvas draws it on the baked line, turned to the line or to a fixed angle.
 */
import { resolveMarkerSize, type MarkerPaint } from '@weasel-js/stroke';
import type { MarkerDrawing, MarkerRef } from '@weasel-js/paint';
import {
  isNonUniform, multiply, pathToD, uniformScaleOf, type Affine, boundsOfPath, pathFromD, transformPath,
} from '@weasel-js/geom';
import type { Matrix, SvgStroke } from '../types';
import { paintOfPart } from './markerPaints';

/** What a head does under a transform beside scaling: turn by `by`, or, for what no angle holds, move its shape
 *  through `shape`. */
export type HeadTurn = { by: number; shape?: undefined } | { by?: undefined; shape: Matrix };

/** What `linear` does to a head at `orient`, beside scaling it; null for nothing. A head following its line turns
 *  with it, so only a mirror shows: the line's tangent is found again, and the head's two sides are not swapped. */
export function headTurn(orient: 'auto' | number, linear: Affine): HeadTurn | null {
  const [a, b, c, d] = linear;
  const det = a * d - b * c;
  const scale = uniformScaleOf(linear);
  if (!(scale > 0)) return null;
  if (orient === 'auto') return det < 0 ? { shape: [1, 0, 0, -1, 0, 0] } : null;
  if (det > 0 && !isNonUniform(linear)) {
    const by = Math.atan2(b, a);
    return Math.abs(by) < 1e-9 ? null : { by };
  }
  const cos = Math.cos(orient);
  const sin = Math.sin(orient);
  return { shape: multiply(multiply([cos, -sin, sin, cos, 0, 0], [a / scale, b / scale, c / scale, d / scale, 0, 0]), [cos, sin, -sin, cos, 0, 0]) };
}

/** `drawing`, one unit of it drawn `unit` long, turned by `turn`. */
export function drawingThrough(drawing: MarkerDrawing, turn: HeadTurn | null, unit: number): MarkerDrawing {
  if (!turn) return drawing;
  if (!turn.shape) return { ...drawing, orient: (drawing.orient as number) + turn.by };
  const m = turn.shape;
  const path = pathFromD(drawing.d);
  // A paint in coordinates is about the same anchor, so it goes through as it is; only one the box places takes `unit`.
  const through = (paint: MarkerPaint): MarkerPaint => {
    const placed = typeof paint === 'object' && 'units' in paint && paint.units !== 'bounds';
    return paintOfPart(paint, { m, box: () => boundsOfPath(path), whole: true, unit: placed ? 1 : unit }, () => {});
  };
  const { fill, outline } = drawing;
  return {
    ...drawing,
    d: pathToD(transformPath(path, m)),
    ...(fill !== undefined ? { fill: through(fill) } : {}),
    ...(outline?.paint !== undefined ? { outline: { ...outline, paint: through(outline.paint) } } : {}),
  };
}

type Heads = Pick<SvgStroke, 'markerStart' | 'markerMid' | 'markerEnd'>;

/** The heads of `stroke`, its lengths already scaled, that `m` turns or mirrors: those carrying a drawing. One named
 *  by a key alone is the registry's, or an id whose turn is taken as its marker is read (`userLinearOf`). */
export function headsThrough(stroke: SvgStroke, m: Affine): Heads {
  const width = typeof stroke.width === 'number' ? stroke.width : stroke.width.px;
  const out: Heads = {};
  for (const role of ['markerStart', 'markerMid', 'markerEnd'] as const) {
    const ref: MarkerRef | undefined = stroke[role];
    if (typeof ref !== 'object' || !ref.drawing) continue;
    const turn = headTurn(ref.drawing.orient ?? 'auto', m);
    if (turn) out[role] = { ...ref, drawing: drawingThrough(ref.drawing, turn, resolveMarkerSize(ref, width)) };
  }
  return out;
}
