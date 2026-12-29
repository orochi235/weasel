import { resolveScreenLength } from '@weasel-js/paint';
import { lerp, maxOf } from '@weasel-js/geom';
import { resolveTextStyle, separatesWords } from '@weasel-js/text';
import { HARD_BREAKS } from '../text/hardBreaks';
import { grown, type Box, type InkLine, type TextInk } from '../text/textBounds';
import { heldOf } from '../text/textAnchor';
import type { SvgTextNode } from '../types';

/** `node`'s box as one line, for text no face measures, held where it is anchored. */
function wholeAsLine(node: SvgTextNode): InkLine {
  const text = node.text.split(HARD_BREAKS);
  const glyphs = maxOf(text, (line) => line.length);
  return {
    minX: node.x, minY: node.y, maxX: node.x + node.width, maxY: node.y + node.height,
    glyphs, tracked: glyphs, spaces: maxOf(text, (line) => Array.from(line).filter((char) => separatesWords(char.codePointAt(0)!)).length), held: heldOf(node, false)(0),
  };
}

/** How far a text's letter or word spacing reaches at most: the most a track gives it, and what it rests at. */
export interface Spacings { letter: number; word: number }

/**
 * The box `node`'s lines ink, in its unturned frame, at a font size up to `size` and spacings up to `spacing`,
 * given its `ink` at rest. SVG sets a line where it was written whatever its type grows to: from its top, or on its
 * baseline where a layout placed it, and never wraps it again. A line grows from the point its `x` anchors, by its
 * glyphs' advances scaled with the type, while letter and word spacing stay in user units: so its width at the
 * largest is its advances, the measured width less its tracking, times the ratio, plus a spacing per glyph and per space.
 */
export function grownLines(node: SvgTextNode, ink: TextInk, size: number, spacing: Spacings): { box: Box; pxReach: number } {
  const style = resolveTextStyle(node.style);
  const ratio = Math.max(1, style.fontSize > 0 ? size / style.fontSize : 1);
  const rest = resolveScreenLength(node.style?.letterSpacing ?? 0, 1);
  const letter = Math.max(rest, spacing.letter);
  const word = Math.max(0, spacing.word);
  const out: Box = { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
  for (const line of ink.lines.length > 0 ? ink.lines : [wholeAsLine(node)]) {
    const width = line.maxX - line.minX;
    const advances = Math.max(0, width - line.tracked * rest);
    const more = Math.max(0, advances * ratio + line.tracked * letter + line.spaces * word - (advances + line.tracked * rest));
    const y = line.baseline ?? line.minY;
    out.minX = Math.min(out.minX, line.minX - more * line.held);
    out.maxX = Math.max(out.maxX, line.maxX + more * (1 - line.held));
    out.minY = Math.min(out.minY, lerp(y, line.minY, ratio));
    out.maxY = Math.max(out.maxY, lerp(y, line.maxY, ratio));
  }
  return { box: grown(out, ink.reach + ink.overhang * ratio), pxReach: ink.pxReach };
}
