/**
 * The glyph a face draws for a glyph its `cmap` names, once `GSUB`'s required variation feature (`rvrn`) has run at the
 * face's coordinates. A shaper applies `rvrn` to every run before any other feature, so text the browser draws below
 * the outline threshold shows its result; drawing the bare `cmap` glyph above it would change the shape there.
 *
 * Scope: `rvrn` alone, through its single-substitution lookups (type 1, and type 1 behind an Extension), in LookupList
 * order. Optional and contextual features stay with the shaper: a glyph-by-glyph face cannot apply them.
 */

import { coverageIndex } from '../gposPairValue';
import { tableOf } from '../sfnt';
import { substitutionAt } from './featureSubstitution';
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
    return readRequired(v, coords, workBudget(v.byteLength));
  } catch (err) {
    if (err instanceof OverBudget) return null;
    throw err;
  }
}

function readRequired(
  v: DataView, coords: readonly number[] | undefined, spend: (steps: number) => void,
): ((gid: number) => number) | null {
  const lookups = inRange(() => {
    if (v.getUint16(0) !== 1) return null;
    const featureList = v.getUint16(6);
    const lookupList = v.getUint16(8);
    const variations = v.getUint16(2) >= 1 && v.byteLength >= 14 ? v.getUint32(10) : 0;
    const swaps = variations ? substitutionAt(v, variations, coords, spend)?.swaps : undefined;
    const indexes = new Set<number>();
    const count = v.getUint16(featureList);
    if (featureList + 2 + count * 6 > v.byteLength) return null;
    spend(count);
    for (let i = 0; i < count; i++) {
      const rec = featureList + 2 + i * 6;
      if (v.getUint32(rec) !== 0x7276726e /* rvrn */) continue;
      const feature = swaps?.get(i) ?? featureList + v.getUint16(rec + 4);
      const n = v.getUint16(feature + 2);
      if (feature + 4 + n * 2 > v.byteLength) continue;
      spend(n);
      for (let k = 0; k < n; k++) indexes.add(v.getUint16(feature + 4 + k * 2));
    }
    return [...indexes].sort((a, b) => a - b).map((index) => singleSubtables(v, lookupList, index, spend));
  });
  const applied = lookups?.filter((subtables) => subtables.length > 0);
  if (!applied?.length) return null;
  const memo = new Map<number, number>();
  return (gid) => {
    const hit = memo.get(gid);
    if (hit !== undefined) return hit;
    let glyph = gid;
    for (const subtables of applied) glyph = substitute(v, subtables, glyph);
    if (memo.size >= MEMO_LIMIT) memo.clear();
    memo.set(gid, glyph);
    return glyph;
  };
}

/** The SingleSubst subtables of lookup `index`, extensions unwrapped; none for a lookup of another type. */
function singleSubtables(v: DataView, lookupList: number, index: number, spend: (steps: number) => void): number[] {
  return inRange(() => {
    if (index >= v.getUint16(lookupList)) return [];
    const lookup = lookupList + v.getUint16(lookupList + 2 + index * 2);
    const type = v.getUint16(lookup);
    const count = v.getUint16(lookup + 4);
    if (lookup + 6 + count * 2 > v.byteLength) return [];
    spend(count);
    const offsets: number[] = [];
    for (let j = 0; j < count; j++) {
      let sub = lookup + v.getUint16(lookup + 6 + j * 2);
      let subType = type;
      if (type === 7) {
        if (sub + 8 > v.byteLength) continue;
        subType = v.getUint16(sub + 2);
        sub += v.getUint32(sub + 4);
      }
      if (subType === 1) offsets.push(sub);
    }
    return offsets;
  }) ?? [];
}

/** `glyph` as the first of `subtables` covering it substitutes it, or unchanged where none does. */
function substitute(v: DataView, subtables: readonly number[], glyph: number): number {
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
  return glyph;
}
