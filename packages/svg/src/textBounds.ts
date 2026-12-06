/** How far live text inks, for the automatic `viewBox`: its box and its stroke. */
import { DEFAULT_MITER_LIMIT, resolveScreenLength, type Stroke } from '@weasel-js/paint';
import type { SvgTextNode } from './types';

type Box = { minX: number; minY: number; maxX: number; maxY: number };

/**
 * `node`'s box in its unturned frame, grown by the farthest any of its strokes reaches past a glyph's
 * edge. A `{ px }` width is taken at one document unit per pixel, as the root draws without a `width`.
 */
export function textInkBox(node: SvgTextNode): Box {
  const b = { minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height };
  const reach = Math.max(strokeReach(node.stroke), ...(node.runs ?? []).map((r) => strokeReach(r.stroke)));
  return { minX: b.minX - reach, minY: b.minY - reach, maxX: b.maxX + reach, maxY: b.maxY + reach };
}

/** How far `stroke` paints past the glyph edge it runs along: a miter join, SVG's default, out to its limit. */
function strokeReach(stroke: Stroke | undefined): number {
  if (!stroke?.paint) return 0;
  const width = resolveScreenLength(stroke.width ?? 1, 1);
  const side = stroke.align === 'inner' ? 0 : stroke.align === 'outer' ? width : width / 2;
  const join = stroke.join ?? 'miter';
  return join === 'miter' ? side * Math.max(1, stroke.miterLimit ?? DEFAULT_MITER_LIMIT) : side;
}
