/**
 * The boxes of the glyphs a painting has placed, asked whether a new glyph
 * overlaps one in a later group.
 *
 * Glyphs arrive line by line and across each line, so the ones placed
 * together lie together: every {@link FAN} boxes in a row share a parent
 * holding their union, every {@link FAN} parents one of their own, and a
 * question skips whatever its box misses. Kept in arrays the next painting
 * refills.
 */

const FAN_BITS = 4;
const FAN = 1 << FAN_BITS;
/** Numbers a box: `x0 y0 x1 y1`, then the newest group of any glyph in it. */
const STRIDE = 5;
/** Most boxes the arrays keep room for between paintings. */
const KEEP_MAX = 1 << 14;

/** `levels[0]` holds the glyphs, and each level after it the unions of the one before. */
let levels: number[][] = [];
let count = 0;

/** Forget every box. */
export function clearBoxes(): void {
  if (count > KEEP_MAX) levels = [];
  count = 0;
}

/** Add the box of a glyph placed in group `group`. */
export function addBox(x0: number, y0: number, x1: number, y1: number, group: number): void {
  let n = count++;
  for (let level = 0; ; level++) {
    const row = levels[level] ?? (levels[level] = []);
    const at = n * STRIDE;
    // A level's second box is what calls for a parent, whose first child is then complete.
    if (level > 0 && n === 0 && count === (1 << (FAN_BITS * (level - 1))) + 1) {
      const below = levels[level - 1];
      for (let k = 0; k < STRIDE; k++) row[k] = below[k];
    }
    if (level === 0 || (count - 1) % (1 << (FAN_BITS * level)) === 0) {
      row[at] = x0; row[at + 1] = y0; row[at + 2] = x1; row[at + 3] = y1; row[at + 4] = group;
    } else {
      if (x0 < row[at]) row[at] = x0;
      if (y0 < row[at + 1]) row[at + 1] = y0;
      if (x1 > row[at + 2]) row[at + 2] = x1;
      if (y1 > row[at + 3]) row[at + 3] = y1;
      if (group > row[at + 4]) row[at + 4] = group;
    }
    if (n === 0) return;
    n >>= FAN_BITS;
  }
}

/** Whether the box overlaps that of a glyph in a group after `group`. Boxes that only touch do not. */
export function overlapsAfter(x0: number, y0: number, x1: number, y1: number, group: number): boolean {
  if (count === 0) return false;
  let top = 0;
  for (let n = count - 1; n > 0; n >>= FAN_BITS) top++;
  return hits(top, 0, x0, y0, x1, y1, group);
}

function hits(level: number, n: number, x0: number, y0: number, x1: number, y1: number, group: number): boolean {
  const row = levels[level];
  const at = n * STRIDE;
  if (row[at + 4] <= group || row[at] >= x1 || row[at + 2] <= x0 || row[at + 1] >= y1 || row[at + 3] <= y0) return false;
  if (level === 0) return true;
  const first = n * FAN;
  const end = Math.min(first + FAN, ((count - 1) >> (FAN_BITS * (level - 1))) + 1);
  // Newest first: what a glyph overlaps is most often the one before it.
  for (let k = end - 1; k >= first; k--) if (hits(level - 1, k, x0, y0, x1, y1, group)) return true;
  return false;
}
