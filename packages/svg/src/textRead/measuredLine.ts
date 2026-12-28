/** The runs of one line of a `<text>`, laid out alone to say where each glyph's pen falls. */
import { resolveScreenLength } from '@weasel-js/core';
import { layoutRuns, resolveRuns, resolveTextStyle, type StyledRun, type TextStyle } from '@weasel-js/text';
import { advancesOf } from './textChunks';

type Line = ReturnType<typeof layoutRuns>['lines'][number];

/** The letter spacing `run` is set at, in user units. */
export const spacingOf = (run: StyledRun, inherited: TextStyle['letterSpacing']): number =>
  resolveScreenLength(run.letterSpacing ?? inherited ?? 0, 1);

/** The paragraph's way, for messages. */
export const wayOf = (rtl: boolean): string => (rtl ? 'right to left' : 'left to right');

/** Whether every glyph reads the paragraph's way: a shift that moves the
 *  glyphs after one moves only those on one side of it. */
const allRead = (line: Line, rtl: boolean): boolean => line.cells.every((c) => c.level % 2 === (rtl ? 1 : 0));

/** `runs`, `glyphs` glyphs, on a line of their own in `style`, or `null` where
 *  the layout does not give one with a cell per glyph. */
function lineOf(runs: readonly StyledRun[], glyphs: number, style: TextStyle, rtl: boolean): Line | null {
  const resolved = resolveTextStyle(style);
  const { lines } = layoutRuns(resolveRuns(runs, resolved), {
    maxWidth: Infinity, lineHeight: resolved.lineHeight, align: rtl ? 'right' : 'left',
    direction: rtl ? 'rtl' : 'ltr', tabSize: resolved.tabSize,
  });
  return lines.length === 1 && lines[0]!.cells.length === glyphs ? lines[0]! : null;
}

/** Whether a bidi engine lays every glyph of `run` the paragraph's way, measured or not. */
export function readsAllOneWay(run: StyledRun, style: TextStyle, rtl: boolean): boolean {
  const line = lineOf([run], Array.from(run.text).length, style, rtl);
  return !!line && allRead(line, rtl);
}

/** Each glyph's pen, by cell: its left edge, or in right-to-left text the
 *  right edge of the glyph itself. A cell's advance would carry the kerning
 *  before the glyph to its left past that edge. */
function pensOf(line: Line, rtl: boolean): number[] {
  const pens = line.cells.map((c) => c.x);
  if (rtl) for (const g of line.glyphs) pens[g.cell] = g.x + g.advance;
  return pens;
}

/**
 * Where each glyph's pen sits, from the first glyph's, with `runs`, `glyphs`
 * glyphs, on one line in `style`: its left edge, or in right-to-left text its
 * right; and how far each glyph carries the pen. A reason instead where no loaded face
 * measures them all or a glyph reads against the paragraph.
 */
export function measuredPens(
  runs: readonly StyledRun[], glyphs: number, style: TextStyle, rtl: boolean,
): { pens: number[]; adv: number[] } | string {
  const line = lineOf(runs, glyphs, style, rtl);
  if (!line || !(line.x1 > line.x0)) return 'no loaded face measures its glyphs';
  if (!allRead(line, rtl)) {
    return `in ${rtl ? 'right-to-left' : 'left-to-right'} text it is read only where a bidi engine says every glyph reads ${wayOf(rtl)}`;
  }
  const pens = pensOf(line, rtl);
  return { pens: pens.map((p) => p - pens[0]!), adv: advancesOf(line, pens, rtl) };
}
