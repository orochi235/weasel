/**
 * The ribbon an inner- or outer-aligned stroke is cut from, wherever the
 * ribbon cannot be built on its side of the path in place.
 */
import { resolveScreenLength, scaleVertexWidth, type MarkerRef, type Stroke, type VertexWidth } from '@weasel-js/paint';
import { createPart } from '@weasel-js/registry';
import { markerKeyOf } from './markerInset';

/** Compared by reference in the ribbon cache, so the doubled copy is the same
 *  array on every call that passes the same source array. */
const doubledVertexWidths = createPart(
  (widths: VertexWidth[]): VertexWidth[] => widths.map((w) => scaleVertexWidth(w, 2)),
);

/** `ref` sized at `width` where it was sized by the stroke's width. */
const pinned = (ref: MarkerRef | undefined, width: number): MarkerRef | undefined =>
  ref === undefined || (typeof ref !== 'string' && ref.size !== undefined) ? ref : { key: markerKeyOf(ref), size: width };

/**
 * `stroke` centered and twice as wide, its `{ px }` width read at scale 1: the
 * ribbon an aligned stroke is cut from. Its markers keep the size the stroke's
 * own width gives them, so the line stops short of each head as far as the
 * head drawn at that size needs.
 */
export function alignedRibbonStroke(stroke: Stroke): Stroke {
  const width = resolveScreenLength(stroke.width ?? 1, 1);
  const out: Stroke = { ...stroke, width: width * 2, align: 'center' };
  if (stroke.vertexWidths) out.vertexWidths = doubledVertexWidths(stroke.vertexWidths);
  if (stroke.markerStart !== undefined) out.markerStart = pinned(stroke.markerStart, width);
  if (stroke.markerMid !== undefined) out.markerMid = pinned(stroke.markerMid, width);
  if (stroke.markerEnd !== undefined) out.markerEnd = pinned(stroke.markerEnd, width);
  return out;
}
