/** How far live text inks, for the automatic `viewBox`: its box, its laid-out lines and glyphs, and its stroke. */
import { DEFAULT_MITER_LIMIT, resolveScreenLength, type Stroke } from '@weasel-js/paint';
import { boundsOfPath } from '@weasel-js/core';
import { layoutTextPose, TextOutlinesError, textToPathsByPaint, type TextPoseLayout } from '@weasel-js/text';
import { layoutMeasured } from './laidLines';
import type { SvgTextNode } from './types';

/** The lines a text node lays out into, as `SerializeOptions.textLayout` gives them. */
export type TextLayoutOf = (node: SvgTextNode) => TextPoseLayout | null | undefined;

export type Box = { minX: number; minY: number; maxX: number; maxY: number };

/** What live text inks: `box` in its unturned frame, and how far its `{ px }` strokes reach past it in root units. */
export interface TextInk {
  box: Box;
  /** A non-scaling stroke reaches as far under any transform, so it grows the box after its frame maps it. */
  pxReach: number;
}

/**
 * `node`'s box in its unturned frame, taking in each line `layoutOf` lays it out into, or with none, each
 * line the renderer's layout gives it unwrapped, as SVG text is written without one; and grown by
 * the farthest any of its user-unit strokes reaches past a glyph's edge, beside how far its `{ px }`
 * strokes reach, taken at one document unit per pixel, as the root draws without a `width`.
 */
export function textInkBox(node: SvgTextNode, layoutOf?: TextLayoutOf): TextInk {
  const b = { minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height };
  const layout = layoutOf ? layoutOf(node) : layoutTextPose(node.style?.wrap ? { ...node, style: { ...node.style, wrap: false } } : node);
  if (layout && layoutMeasured(layout, node.text)) {
    for (const line of layout.laid.lines) {
      b.minX = Math.min(b.minX, layout.x + line.x0);
      b.minY = Math.min(b.minY, layout.y + line.y0);
      b.maxX = Math.max(b.maxX, layout.x + line.x1);
      b.maxY = Math.max(b.maxY, layout.y + line.y1);
    }
    // Glyphs are drawn where the given layout puts them; unwrapped lines are not where the outlines would be.
    const ink = layoutOf ? glyphInk(node) : null;
    if (ink) Object.assign(b, union(b, ink));
  }
  let reach = 0;
  let pxReach = 0;
  const take = (stroke: Stroke | undefined): void => {
    if (typeof stroke?.width === 'object') pxReach = Math.max(pxReach, strokeReach(stroke));
    else reach = Math.max(reach, strokeReach(stroke));
  };
  take(node.stroke);
  for (const run of node.runs ?? []) take(run.stroke);
  return { box: grown(b, reach), pxReach };
}

/**
 * Where `node`'s glyphs ink in its unturned frame, which a slanted or shifted glyph can put past its line box, or
 * `null` where a face it is set in has no outlines loaded.
 */
function glyphInk(node: SvgTextNode): Box | null {
  let parts: ReturnType<typeof textToPathsByPaint>;
  try {
    parts = textToPathsByPaint(node, { x: node.x, y: node.y, width: node.width, height: node.height });
  } catch (e) {
    if (e instanceof TextOutlinesError) return null;
    throw e;
  }
  let out: Box | null = null;
  for (const part of parts) {
    const r = boundsOfPath(part.path);
    const box = { minX: r.x, minY: r.y, maxX: r.x + r.width, maxY: r.y + r.height };
    out = out ? union(out, box) : box;
  }
  return out;
}

const union = (a: Box, b: Box): Box => ({
  minX: Math.min(a.minX, b.minX), minY: Math.min(a.minY, b.minY), maxX: Math.max(a.maxX, b.maxX), maxY: Math.max(a.maxY, b.maxY),
});

/** `b` grown by `by` on every side. */
export function grown(b: Box, by: number): Box {
  return { minX: b.minX - by, minY: b.minY - by, maxX: b.maxX + by, maxY: b.maxY + by };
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
