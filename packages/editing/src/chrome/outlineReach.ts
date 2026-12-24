/** How far a selection outline's stroke paints past the edge it is drawn along. */
import { DEFAULT_MITER_LIMIT, type CommandStroke } from '@weasel-js/paint';
import { markerReach, widestStrokeWidth } from '@weasel-js/stroke';

/** A length in screen pixels and one in world units, to be added together. */
export interface OutlineReach { px: number; world: number }

const LINE = { kind: 'solid', color: '#000' } as const;

/** The farthest `stroke`, `widthPx` screen pixels wide, paints past its edge:
 *  a miter's tip, a square cap's corner, and any markers included. */
export function outlineReach(stroke: CommandStroke, widthPx: number): OutlineReach {
  const align = stroke.align ?? 'outer';
  const side = align === 'outer' ? 1 : align === 'center' ? 0.5 : 0;
  const corner = Math.max(Math.SQRT2, (stroke.join ?? 'miter') === 'miter' ? stroke.miterLimit ?? DEFAULT_MITER_LIMIT : 0);
  // Painted, as the layer draws it: a head in the line's paint reaches nowhere on a stroke with none.
  const heads = markerReach({ ...stroke, paint: LINE, width: { px: widthPx } });
  return {
    px: widthPx * side * corner + heads.px,
    world: widestStrokeWidth(0, stroke.vertexWidths) * side * corner + heads.world,
  };
}
