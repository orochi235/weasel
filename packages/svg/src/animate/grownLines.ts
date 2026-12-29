import { lerp } from '@weasel-js/geom';
import { resolveTextStyle } from '@weasel-js/text';
import { estimatedLines, grown, type Box, type InkLine, type TextInk } from '../text/textBounds';
import type { SvgTextNode } from '../types';

export type Range = readonly [number, number];
export interface Spacings { letter: Range; word: Range }

/** Holds the advance and every glyph origin, including when tracking moves the pen backward. */
function horizontalInk(line: InkLine, ratio: number, letter: number, word: number): Range {
  let pen = 0;
  let min = 0;
  let max = 0;
  for (const part of line.advances) {
    const glyph = part.glyph * (part.scales ? ratio : 1);
    const next = pen + glyph + (part.tracks ? letter : part.letter) + (part.word ? word : 0);
    min = Math.min(min, next);
    const pullsBack = next < pen || (part.tracks && letter < part.letter) || (part.word && word < 0);
    max = Math.max(max, next, pullsBack ? pen + glyph : pen);
    pen = next;
  }
  const x = lerp(line.minX, line.maxX, line.held) - pen * line.held;
  return [x + min, x + max];
}

/** The ink of each written chunk over the extrema of its size and spacing, from its fixed anchor and baseline. */
export function grownLines(node: SvgTextNode, ink: TextInk, sizes: Range, spacing: Spacings): { box: Box; pxReach: number } {
  const fontSize = resolveTextStyle(node.style).fontSize;
  const ratios = fontSize > 0 ? sizes.map((size) => size / fontSize) : [1];
  const out: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  let overhangScale = 1;
  for (const line of ink.lines.length > 0 ? ink.lines : estimatedLines(node)) {
    const y = line.baseline ?? line.minY;
    for (const ratio of ratios) {
      out.minY = Math.min(out.minY, line.minY, lerp(y, line.scalableY[0], ratio));
      out.maxY = Math.max(out.maxY, line.maxY, lerp(y, line.scalableY[1], ratio));
      if (line.advances.some(({ scales }) => scales)) overhangScale = Math.max(overhangScale, ratio);
      for (const letter of spacing.letter) for (const word of spacing.word) {
        const [min, max] = horizontalInk(line, ratio, letter, word);
        out.minX = Math.min(out.minX, line.minX, min);
        out.maxX = Math.max(out.maxX, line.maxX, max);
      }
    }
  }
  return { box: grown(out, ink.reach + ink.overhang * overhangScale), pxReach: ink.pxReach };
}
