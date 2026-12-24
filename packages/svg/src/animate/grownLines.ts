import { resolveScreenLength } from '@weasel-js/paint';
import { lerp, maxOf } from '@weasel-js/geom';
import { resolveTextStyle } from '@weasel-js/text';
import { HARD_BREAKS } from '../hardBreaks';
import { grown, type Box, type InkLine, type TextInk } from '../textBounds';
import { anchorOffset } from '../textAnchor';
import type { SvgTextNode } from '../types';

/** `node`'s box as one line, for text no face measures. */
const wholeAsLine = (node: SvgTextNode): InkLine => ({
  minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height,
  glyphs: maxOf(node.text.split(HARD_BREAKS), (line) => line.length),
});

/** Which point of `line`, from its left edge at 0 to its right at 1, stays put as it grows: the box's edge or center it lies on. */
function heldAt(node: SvgTextNode, line: InkLine): number {
  const off = [0, 0.5, 1].map((k) => Math.abs(lerp(line.minX, line.maxX, k) - (node.x + node.width * k)));
  const own = node.width > 0 ? anchorOffset(node.style, node.width, node.text) / node.width : 0;
  const least = Math.min(...off);
  return off[own * 2] <= least + 1e-6 ? own : off.indexOf(least) / 2;
}

/**
 * The box `node`'s lines ink, in its unturned frame, at a font size up to `size` and a letter spacing up to `spacing`,
 * given its `ink` at rest. SVG sets a line where it was written whatever its type grows to: from its top, or on its
 * baseline where a layout placed it, and never wraps it again.
 */
export function grownLines(node: SvgTextNode, ink: TextInk, size: number, spacing: number): { box: Box; pxReach: number } {
  const style = resolveTextStyle(node.style);
  const ratio = Math.max(1, style.fontSize > 0 ? size / style.fontSize : 1);
  const wider = Math.max(0, spacing - resolveScreenLength(node.style?.letterSpacing ?? 0, 1));
  const out: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const line of ink.lines.length > 0 ? ink.lines : [wholeAsLine(node)]) {
    const width = line.maxX - line.minX;
    const more = width * (ratio - 1) + line.glyphs * wider;
    const held = heldAt(node, line);
    const y = line.baseline ?? line.minY;
    out.minX = Math.min(out.minX, line.minX - more * held);
    out.maxX = Math.max(out.maxX, line.maxX + more * (1 - held));
    out.minY = Math.min(out.minY, lerp(y, line.minY, ratio));
    out.maxY = Math.max(out.maxY, lerp(y, line.maxY, ratio));
  }
  return { box: grown(out, ink.reach + ink.overhang * ratio), pxReach: ink.pxReach };
}
