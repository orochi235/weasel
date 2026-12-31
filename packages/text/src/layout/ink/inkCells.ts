/**
 * Which of a laid-out text's cells put ink down, for a drawing that needs some glyphs of a text without the rest.
 * Layout never reads it, so the glyphs left out keep their shaping, their kerning, and their room.
 */
import { cachedFontVariant, glyphMetricsOf } from '@weasel-js/font';
import type { ResolvedRun } from '../../runs/resolveRuns';
import { splitsPairAt } from '../../runs/codePointCuts';
import { isHardLineBreak } from '../lineBreak/lineBreaks';

/**
 * Half-open spans of cells, `[from, to)`, in increasing order and apart. A cell is counted from the first line's
 * first across every line's `LaidOutLineBox.cells`, so its number does not depend on where the lines wrap. A cluster
 * drawn as one glyph, a ligature or an emoji of several code points, is inked by the one cell of its that draws it.
 */
export type InkCells = readonly (readonly [from: number, to: number])[];

/** Whether `ink` inks cell `at`; every cell when it is absent. */
export function inksCell(ink: InkCells | undefined, at: number): boolean {
  if (ink === undefined) return true;
  let lo = 0, hi = ink.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (ink[mid][1] <= at) lo = mid + 1;
    else hi = mid;
  }
  return lo < ink.length && ink[lo][0] <= at;
}

/** The spans that ink `cells`, given in any order. */
export function inkCellsOf(cells: Iterable<number>): InkCells {
  const out: [number, number][] = [];
  for (const at of [...cells].sort((a, b) => a - b)) {
    const last = out.at(-1);
    if (last !== undefined && at <= last[1]) last[1] = Math.max(last[1], at + 1);
    else out.push([at, at + 1]);
  }
  return out;
}

/** What `ink` inks of `runs`: for each run, whether each UTF-16 unit of its text is in an inked cell. A hard line break,
 *  which has no cell, goes with the unit before it. */
export function inkedUnits(runs: readonly ResolvedRun[], ink: InkCells): boolean[][] {
  let cell = 0;
  let inked = false;
  let drawn = 0;
  return runs.map((run) => {
    const { text } = run;
    // A run whose face has no metrics lays out no cell.
    const laid = glyphMetricsOf(cachedFontVariant(run.fontFamily, run.fontWeight, run.fontStyle)) !== null;
    const units: boolean[] = [];
    while (units.length < text.length) {
      const cp = text.codePointAt(units.length)!;
      // A pair two runs split is one cell, laid out in the run holding its first half.
      const joins = units.length === 0 && splitsPairAt(runs, drawn);
      if (laid && !joins && !isHardLineBreak(cp)) inked = inksCell(ink, cell++);
      units.push(inked);
      if (cp > 0xffff) units.push(inked);
    }
    drawn += text.length;
    return units;
  });
}
