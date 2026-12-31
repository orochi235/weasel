/**
 * Kerning on a line a bidi engine orders. A pair is kerned only where its two
 * characters read the same way side by side, so the gap across a change of
 * embedding level is dropped before anything measures it.
 */
import type { AnalyzedParagraphs, LineOrder } from './bidiLines';
import { isNonspacingMark, type Entry } from '../measure/layoutEntries';
import type { Line } from '../measure/layoutLines';
import { SOFT_HYPHEN } from '../lineBreak/wrapLines';

/** Below this, a code point neither reads right to left nor steers what does. */
const FIRST_RTL = 0x590;

/** Zero the kerning of each of `entries[from, from + levels.length)` whose level differs from that of the
 *  entry it was kerned against. A negative or missing level is a position the engine removed, read through
 *  as kerning reads through a nonspacing mark and a soft hyphen. */
function dropAcrossLevels(entries: readonly Entry[], from: number, levels: ArrayLike<number>): boolean {
  let dropped = false;
  let against = -1;
  for (let k = 0; k < levels.length; k++) {
    const e = entries[from + k];
    const level = levels[k];
    if (!(level >= 0) || e.cp === SOFT_HYPHEN || isNonspacingMark(e.cp)) continue;
    if (e.kerningBefore !== 0 && against >= 0 && level !== against) {
      e.kerningBefore = 0;
      dropped = true;
    }
    against = level;
  }
  return dropped;
}

/** Drop the kerning across every level boundary in the text, before the wrap measures it. */
export function dropPartedKerning(
  entries: readonly Entry[], paragraphs: AnalyzedParagraphs, direction: 'ltr' | 'rtl' | 'auto',
): void {
  if (direction !== 'rtl' && entries.every((e) => e.cp < FIRST_RTL)) return;
  for (const { start, end } of paragraphs.spans) {
    let kerned = false;
    for (let k = start; k < end && !kerned; k++) kerned = entries[k].kerningBefore !== 0;
    if (kerned) dropAcrossLevels(entries, start, paragraphs.reorder(start, end).levels);
  }
}

/** Drop the kerning `order` parts on `line` itself, and measure it again without. Rule L1 levels the white
 *  space a line ends in only once the line is known, so a pair the paragraph kept can still part here. */
export function settleLineKerning(line: Line, order: LineOrder): void {
  const { entries } = line;
  if (!entries.some((e) => e.kerningBefore !== 0)) return;
  let dropped = dropAcrossLevels(entries, 0, order.levels);
  const slots = new Array<number>(entries.length).fill(0);
  order.visual.forEach((pos, slot) => { slots[pos] = slot; });
  for (let k = 1; k < entries.length; k++) {
    if (entries[k].kerningBefore === 0 || Math.abs(slots[k] - slots[k - 1]) === 1) continue;
    entries[k].kerningBefore = 0;
    dropped = true;
  }
  if (!dropped) return;
  let width = 0;
  for (const e of entries) width += e.kerningBefore + e.advance + e.tracking;
  line.width = width;
}
