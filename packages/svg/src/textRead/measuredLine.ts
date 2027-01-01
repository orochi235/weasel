/** The runs of one line of a `<text>`, laid out alone to say where each glyph's pen falls. */
import { resolveScreenLength } from '@weasel-js/core';
import { layoutRuns, resolveRuns, resolveTextStyle, type StyledRun, type TextStyle } from '@weasel-js/text';
import { advancesOf, anchorShare, anchorsAtStart } from './textChunks';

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

const INK_OPTIONAL = /^[\p{White_Space}\p{Default_Ignorable_Code_Point}\u00AD]$/u;

/** A measured cluster has ink, a shaped slot, or only characters that need no ink. */
function measuresEveryCluster(line: Line): boolean {
  const shaped = new Set<number>();

  for (const glyph of line.glyphs) if (glyph.shaped || glyph.fontSize === 0) shaped.add(glyph.cell);
  let measured = false;
  let needsInk = false;
  for (const [index, cell] of line.cells.entries()) {
    measured ||= cell.drawsInk || shaped.has(index);
    needsInk ||= !INK_OPTIONAL.test(String.fromCodePoint(cell.cp));
    if (!cell.clusterEnd) continue;
    if (needsInk && !measured) return false;
    measured = needsInk = false;
  }
  return !needsInk || measured;
}

/**
 * Where each glyph's pen sits, from the first glyph's, with `runs`, `glyphs`
 * glyphs, on one line in `style`: its left edge, or in right-to-left text its
 * right; and how far each glyph carries the pen. The last glyph before one
 * `chunkAt` marks, which starts a text chunk, carries it by its own advance,
 * with no kerning against that chunk. A reason instead where no loaded face
 * measures them all or a glyph reads against the paragraph.
 */
export function measuredPens(
  runs: readonly StyledRun[], glyphs: number, style: TextStyle, rtl: boolean, chunkAt: (i: number) => boolean,
): { pens: number[]; adv: number[] } | string {
  const line = lineOf(runs, glyphs, style, rtl);
  if (!line || !measuresEveryCluster(line)) return 'no loaded face measures its glyphs';
  if (!allRead(line, rtl)) {
    return `in ${rtl ? 'right-to-left' : 'left-to-right'} text it is read only where a bidi engine says every glyph reads ${wayOf(rtl)}`;
  }
  const pens = pensOf(line, rtl);
  const adv = advancesOf(line, pens, rtl);
  // Only an anchor past a chunk's start asks how far the chunk runs.
  if (!anchorsAtStart(anchorShare(style, rtl), rtl)) endChunks(adv, line, runs, style, rtl, chunkAt);
  return { pens: pens.map((p) => p - pens[0]!), adv };
}

/** Set `adv`, in place, for each glyph that ends a chunk another follows on `line`, to what it is at a line's end. */
function endChunks(
  adv: number[], line: Line, runs: readonly StyledRun[], style: TextStyle, rtl: boolean, chunkAt: (i: number) => boolean,
): void {
  if (!adv.some((_, i) => i > 0 && chunkAt(i))) return;
  // A shaper kerns within a run by its glyphs' own advances, so the runs are cut where a chunk starts.
  const cut: StyledRun[] = [];
  let at = 0;
  for (const run of runs) {
    let open = false;
    for (const glyph of Array.from(run.text)) {
      if (open && !chunkAt(at)) cut[cut.length - 1]!.text += glyph;
      else cut.push({ ...run, text: glyph });
      open = true;
      at++;
    }
  }
  const apart = lineOf(cut, adv.length, style, rtl) ?? line;
  const of = apart === line ? runs : cut;
  for (const g of apart.glyphs) {
    if (g.cell + 1 >= adv.length || !chunkAt(g.cell + 1)) continue;
    // Letter spacing follows a glyph to its right, which in right-to-left text is before its pen.
    const spaced = !rtl && apart.cells[g.cell]!.clusterEnd;
    adv[g.cell] = g.advance + (spaced ? spacingOf(of[g.run]!, style.letterSpacing) : 0);
  }
}
