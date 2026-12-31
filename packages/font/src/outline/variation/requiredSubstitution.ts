/**
 * The glyph a face draws for a glyph its `cmap` names, once `GSUB`'s required variation feature (`rvrn`) has run at the
 * face's coordinates. A shaper applies `rvrn` to every run before any other feature, so text the browser draws below
 * the outline threshold shows its result; drawing the bare `cmap` glyph above it would change the shape there.
 *
 * Scope: `rvrn` alone, through its single-substitution lookups (type 1, and type 1 behind an Extension), in LookupList
 * order. Optional and contextual features stay with the shaper: a glyph-by-glyph face cannot apply them.
 */

import { coverageIndex } from '../kerning/gposPairValue';
import { tableOf } from '../container/sfnt';
import { featureLookupSets, layoutSubtables, type LayoutLookup } from '../kerning/layoutLookups';
import { inRange } from './inRange';

/** How many glyphs a face remembers the substitute of. */
const MEMO_LIMIT = 8192;

class OverBudget extends Error {}

/** A counter of index reads that gives up once they pass what an honest `GSUB` of `bytes` needs. */
function workBudget(bytes: number): (steps: number) => void {
  let left = 4 * bytes + 0x10000;
  return (steps) => {
    left -= steps;
    if (left < 0) throw new OverBudget();
  };
}

/**
 * The substitute `rvrn` makes for each glyph at normalized `coords` (all zeros, the stored font, when `undefined`), or
 * `null` for a font whose `GSUB` has no `rvrn` lookup to apply there. A table that runs out of bounds or past its work
 * budget substitutes nothing.
 */
export function requiredSubstitution(
  sfnt: ArrayBuffer, coords: readonly number[] | undefined,
): ((gid: number) => number) | null {
  const v = tableOf(sfnt, 'GSUB');
  if (!v || v.byteLength < 10) return null;
  try {
    return readRequired(v, tableOf(sfnt, 'GDEF'), coords, workBudget(v.byteLength));
  } catch (err) {
    if (err instanceof OverBudget) return null;
    throw err;
  }
}

function readRequired(
  v: DataView, gdef: DataView | null, coords: readonly number[] | undefined, spend: (steps: number) => void,
): ((gid: number) => number) | null {
  if (v.getUint16(0) !== 1) return null;
  const lookupList = v.getUint16(8);
  const sets = featureLookupSets(v, 'rvrn', coords, spend)?.sets;
  if (!sets?.length) return null;
  const byIndex = new Map<number, LayoutLookup>();
  const byOffset = new Map<number, LayoutLookup>();
  const applied = sets.map((indexes) => indexes.flatMap((index) => {
    let lookup = byIndex.get(index);
    if (!lookup) {
      lookup = layoutSubtables(v, lookupList, index, byOffset, spend, gdef, 1, 7, readableSingle);
      byIndex.set(index, lookup);
    }
    spend(lookup.offsets.length);
    return lookup.offsets.length ? [lookup] : [];
  })).filter((set) => set.length > 0);
  if (!applied.length) return null;

  const memo = new Map<number, number>();
  return (gid) => {
    const hit = memo.get(gid);
    if (hit !== undefined) return hit;
    const glyph = substituteFromSets(v, applied, gid);
    if (memo.size >= MEMO_LIMIT) memo.clear();
    memo.set(gid, glyph);
    return glyph;
  };
}

function readableSingle(v: DataView, sub: number): boolean {
  return sub + 6 <= v.byteLength && (v.getUint16(sub) === 1 || v.getUint16(sub) === 2);
}

function substituteFromSets(v: DataView, sets: LayoutLookup[][], gid: number): number {
  for (const set of sets) {
    let glyph = gid;
    let applied = false;
    for (const { offsets, ignores } of set) {
      if (ignores?.(glyph)) continue;
      const next = substitute(v, offsets, glyph);
      if (next === null) continue;
      glyph = next;
      applied = true;
    }
    if (applied) return glyph;
  }
  return gid;
}

/** `glyph` as the first of `subtables` covering it substitutes it, or null where none does. */
function substitute(v: DataView, subtables: readonly number[], glyph: number): number | null {
  for (const sub of subtables) {
    const out = inRange(() => {
      const at = coverageIndex(v, sub + v.getUint16(sub + 2), glyph);
      if (at < 0) return null;
      const format = v.getUint16(sub);
      if (format === 1) return (glyph + v.getInt16(sub + 4) + 0x10000) % 0x10000;
      if (format === 2) return at < v.getUint16(sub + 4) ? v.getUint16(sub + 6 + at * 2) : null;
      return null;
    });
    if (out !== null) return out;
  }
  return null;
}
