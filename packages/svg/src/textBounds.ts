/** How far live text inks, for the automatic `viewBox`: its box, its laid-out lines, and its stroke. */
import { DEFAULT_MITER_LIMIT, resolveScreenLength, type Stroke } from '@weasel-js/paint';
import type { TextPoseLayout } from '@weasel-js/text';
import { layoutMeasured } from './laidLines';
import type { SvgTextNode } from './types';

/** The lines a text node lays out into, as `SerializeOptions.textLayout` gives them. */
export type TextLayoutOf = (node: SvgTextNode) => TextPoseLayout | null | undefined;

type Box = { minX: number; minY: number; maxX: number; maxY: number };

/**
 * `node`'s box in its unturned frame, taking in each line `layoutOf` lays it out into, and grown by
 * the farthest any of its strokes reaches past a glyph's edge. A `{ px }` width is taken at one
 * document unit per pixel, as the root draws without a `width`.
 */
export function textInkBox(node: SvgTextNode, layoutOf?: TextLayoutOf): Box {
  const b = { minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height };
  const layout = layoutOf?.(node);
  if (layout && layoutMeasured(layout, node.text)) {
    for (const line of layout.laid.lines) {
      b.minX = Math.min(b.minX, layout.x + line.x0);
      b.minY = Math.min(b.minY, layout.y + line.y0);
      b.maxX = Math.max(b.maxX, layout.x + line.x1);
      b.maxY = Math.max(b.maxY, layout.y + line.y1);
    }
  }
  let reach = strokeReach(node.stroke);
  for (const run of node.runs ?? []) reach = Math.max(reach, strokeReach(run.stroke));
  return { minX: b.minX - reach, minY: b.minY - reach, maxX: b.maxX + reach, maxY: b.maxY + reach };
}

/** How far `stroke` paints past the glyph edge it runs along: a miter join, SVG's default, out to its limit, and
 *  a dash's square cap out to its corner, which on a diagonal edge lies past half the width along either axis. */
function strokeReach(stroke: Stroke | undefined): number {
  if (!stroke?.paint) return 0;
  const width = resolveScreenLength(stroke.width ?? 1, 1);
  const side = stroke.align === 'inner' ? 0 : stroke.align === 'outer' ? width : width / 2;
  const join = stroke.join ?? 'miter';
  const joined = join === 'miter' ? side * Math.max(1, stroke.miterLimit ?? DEFAULT_MITER_LIMIT) : side;
  const capped = stroke.cap === 'square' && (stroke.dash?.length ?? 0) > 0 ? side * Math.SQRT2 : side;
  return Math.max(joined, capped);
}
