import { paragraphDirection, resolveAlign, type TextDirection, type TextStyle } from '@weasel-js/text';
import { HARD_BREAKS } from './hardBreaks';
import type { LineStart } from './tspanLines';
import type { SvgTextNode } from './types';

/**
 * The direction a text node reads in for SVG, which has no `auto`: the style's
 * own when it states one, otherwise its text's.
 */
export function svgDirection(style: TextStyle | undefined, text: string): TextDirection {
  return paragraphDirection(text, style?.direction ?? 'auto');
}

/**
 * Distance from a text box's left edge to its SVG anchor point: `x` on a
 * `<text>` is where `text-anchor` lands, which is the box's left edge, center
 * or right edge once `align` and the direction resolve to an absolute edge.
 */
export function anchorOffset(style: TextStyle | undefined, width: number, text: string): number {
  const edge = resolveAlign(style?.align ?? 'left', svgDirection(style, text));
  return edge === 'center' ? width / 2 : edge === 'right' ? width : 0;
}

/** UAX #9's paragraph separators, which a line break such as U+2028 is not. */
const PARAGRAPH_BREAK = /[\n\r\u0085\u2029]/;

/** The direction each line of `text`, split at its hard breaks, reads in: its paragraph's, resolved from `auto`. */
function lineDirections(text: string): TextDirection[] {
  const out: TextDirection[] = [];
  const breaks = new RegExp(HARD_BREAKS.source, 'g');
  let paragraph = paragraphDirection(text, 'auto');
  for (let m = breaks.exec(text); ; m = breaks.exec(text)) {
    out.push(paragraph);
    if (m === null) return out;
    if (PARAGRAPH_BREAK.test(m[0])) paragraph = paragraphDirection(text.slice(m.index + m[0].length), 'auto');
  }
}

/**
 * Where each line of `node`'s text opens, written with no layout, where its paragraph reads in another direction
 * than `direction`, the text's: an `auto` direction resolves per paragraph, as the canvas lays it out, so the
 * paragraph's own edge is where `align` puts it. `null` for a line the text's own `x` and anchor place.
 */
export function lineStarts(node: SvgTextNode, direction: TextDirection): (LineStart | null)[] {
  if ((node.style?.direction ?? 'auto') !== 'auto') return [];
  const align = node.style?.align ?? 'left';
  return lineDirections(node.text).map((dir) => {
    if (dir === direction) return null;
    const edge = resolveAlign(align, dir);
    const anchor = edge === 'center' ? 'middle' : (edge === 'left') === (dir === 'ltr') ? 'start' : 'end';
    const x = node.x + (edge === 'center' ? node.width / 2 : edge === 'right' ? node.width : 0);
    return { x, attrs: [`direction="${dir}"`, `text-anchor="${anchor}"`] };
  });
}
