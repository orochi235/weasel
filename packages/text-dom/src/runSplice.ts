/** Text going into runs at a character range, for typing under an armed style and for a paste. */

import { applyStyleToRange, rejoinSplitPairs, snapToCodePoints, type RunStylePatch, type StyledRun } from '@weasel-js/text';

/**
 * `runs` with the characters `[start, end)` replaced by `insert`, splitting
 * whichever runs span the two ends. An inverted range (`end < start`) is empty,
 * so `insert` goes in at `start`. No surrogate pair is cut: a range takes in the
 * whole of one it reaches into, and a caret inside one goes ahead of it. The result is normalized (empty runs
 * dropped, identical neighbors merged) by the same algebra every other write
 * goes through.
 */
export function replaceRunRange(
  runs: readonly StyledRun[],
  start: number,
  end: number,
  insert: readonly StyledRun[],
): StyledRun[] {
  const [first, stop] = snapToCodePoints(runs, start, end);
  const out: StyledRun[] = [];
  let pos = 0;
  let placed = false;
  const place = (): void => {
    if (!placed) for (const r of insert) out.push({ ...r });
    placed = true;
  };
  for (const r of runs) {
    const from = pos;
    pos += r.text.length;
    if (from < first) out.push({ ...r, text: r.text.slice(0, first - from) });
    if (pos >= first) place();
    if (pos > stop) out.push({ ...r, text: r.text.slice(Math.max(0, stop - from)) });
  }
  place();
  // An empty patch over an empty range: this is the array-wide normalization
  // pass, not a styling.
  return applyStyleToRange(rejoinSplitPairs(out), 0, 0, {});
}

/**
 * The styling a character typed at offset `at` joins: the run to its left's,
 * or the first run's at the very start of the text. Typed over the characters
 * `[at, end)`, it takes the first one's. A surrogate pair split across runs is
 * its first half's, as it draws.
 */
export function runStyleAt(authored: readonly StyledRun[], at: number, end: number = at): RunStylePatch {
  const runs = rejoinSplitPairs(authored);
  const [start, stop] = snapToCodePoints(runs, at, end);
  const past = stop > start ? start + 1 : start;
  let pos = 0;
  let found: StyledRun | undefined = runs[0];
  for (const r of runs) {
    if (r.text.length === 0) continue;
    if (pos >= past && pos > 0) break;
    found = r;
    pos += r.text.length;
  }
  if (!found) return {};
  const style: Partial<StyledRun> = { ...found };
  delete style.text;
  return style;
}
