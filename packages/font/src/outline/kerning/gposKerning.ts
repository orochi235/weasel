import { isPairPos, pairValue } from './gposPairValue.ts';
import { featureLookupSets, layoutSubtables, tag, type LayoutLookup } from './layoutLookups.ts';
import { scriptDisablesKerning } from './kerningScripts.ts';
import { inRange } from '../variation/inRange.ts';

/**
 * Pair kerning read straight from a font's GPOS `kern` feature.
 *
 * opentype.js reads GPOS kerning only from lookups of type 2 and skips type 9
 * (Extension), which is where a large font puts its main kerning — Inter's
 * class-based pairs all sit behind one. So the pair lookups are read here,
 * extensions unwrapped.
 *
 * Scope: horizontal pair adjustment (PairPos formats 1 and 2), first glyph's
 * XAdvance, the `kern` lookups of one default LangSys in LookupList order (see
 * `lookupIndexSets`). Contextual and mark positioning are out of scope — they don't
 * change a Latin run's width. Filtering applies to the two adjacent glyphs;
 * this reader does not kern across a skipped mark.
 *
 * `scripts/gen-font.ts` imports this under plain Node, so imports need explicit extensions.
 */

/** How many pairs a face remembers the kerning of before it starts over. */
const PAIR_MEMO_LIMIT = 4096;

/** Kerning between two glyph ids, in font units; negative pulls them together. */
export type PairKerning = (left: number, right: number, leftCodePoint?: number, rightCodePoint?: number) => number;

/**
 * Kerning from the legacy `kern` table alone, for a font {@link gposPairKerning} answers `null` for. opentype.js's own
 * `getKerningValue` reads the default instance's GPOS first, and so brings back pairs that reader ruled out.
 */
export function legacyPairKerning(font: { readonly kerningPairs: Readonly<Record<string, number>> }): PairKerning {
  return (left, right) => font.kerningPairs[`${left},${right}`] ?? 0;
}

/** The change a variable font's instance makes to a value, by its delta set's two indexes in GDEF's item variation store. */
export type ValueDelta = (outer: number, inner: number) => number;

/**
 * Read the `kern` feature's pair lookups from a single-font sfnt (not a
 * collection), at the instance `deltaOf` reads GDEF's variation store for, or
 * the default one without it. `null` when the font has no GPOS table, no `kern` feature its scripts' default text
 * takes, a `kern` feature naming lookups of which none holds a readable pair subtable, or lists naming more lookups than
 * its size allows — the caller then falls back to {@link legacyPairKerning}. A font whose default text takes a `kern`
 * feature that names no lookups, as a feature variation can make it, has kerning turned off: every pair answers 0.
 */
export function gposPairKerning(
  bytes: ArrayBuffer, deltaOf: ValueDelta | null = null, coords?: readonly number[],
): PairKerning | null {
  try {
    return readPairKerning(bytes, deltaOf, coords);
  } catch (err) {
    if (err instanceof OverBudget) return null;
    throw err;
  }
}

function readPairKerning(
  bytes: ArrayBuffer, deltaOf: ValueDelta | null, coords: readonly number[] | undefined,
): PairKerning | null {
  const sfnt = new DataView(bytes);
  // A WOFF's tables are compressed; opentype.js reads those, this does not.
  const version = sfnt.byteLength >= 12 ? tag(sfnt, 0) : '';
  if (version !== '\0\x01\0\0' && version !== 'true' && version !== 'OTTO') return null;
  const v = tableView(sfnt, 'GPOS');
  if (!v || v.byteLength < 10) return null;
  const lookupList = v.getUint16(8);
  const spend = workBudget(sfnt.byteLength);
  const features = featureLookupSets(v, 'kern', coords, spend);
  if (!features) return null;
  const { sets: indexSets, disabledScripts, scripts } = features;
  if (indexSets === null) return () => 0;

  const gdef = tableView(sfnt, 'GDEF');
  const subtablesOf = new Map<number, LayoutLookup>();
  const subtablesAt = new Map<number, LayoutLookup>();
  const lookupSets: LayoutLookup[][] = [];
  for (const indexes of indexSets) {
    const set: LayoutLookup[] = [];
    for (const index of indexes) {
      if (!subtablesOf.has(index)) subtablesOf.set(index, layoutSubtables(v, lookupList, index, subtablesAt, spend, gdef, 2, 9, isPairPos));
      const subtables = subtablesOf.get(index)!;
      spend(subtables.offsets.length);
      if (subtables.offsets.length > 0) set.push(subtables);
    }
    if (set.length > 0) lookupSets.push(set);
  }
  if (lookupSets.length === 0) return null;

  const memo = new Map<number, number>();
  const disabled = disabledScripts.size === 0 ? null : scriptDisablesKerning(disabledScripts, scripts);
  return (left, right, leftCodePoint, rightCodePoint) => {
    if (disabled?.(leftCodePoint, rightCodePoint)) return 0;
    const key = left * 0x10000 + right;
    const hit = memo.get(key);
    if (hit !== undefined) return hit;
    const total = pairKerning(v, lookupSets, left, right, deltaOf);
    // A face lives as long as its registration, and its pairs number up to its glyph count squared.
    if (memo.size >= PAIR_MEMO_LIMIT) memo.clear();
    memo.set(key, total);
    return total;
  };
}

class OverBudget extends Error {}

/**
 * A counter of index reads that gives up once they pass what an honest font of `bytes` needs, so a small GPOS whose
 * tables share one long list cannot hold the parser expanding it.
 */
function workBudget(bytes: number): (steps: number) => void {
  let left = 4 * bytes + 0x10000;
  return (steps) => {
    left -= steps;
    if (left < 0) throw new OverBudget();
  };
}

/** The pair's kerning under the first lookup set that kerns it: each of its lookups' first applying subtable, summed. */
function pairKerning(
  v: DataView, lookupSets: readonly (readonly LayoutLookup[])[], left: number, right: number, deltaOf: ValueDelta | null,
): number {
  for (const lookups of lookupSets) {
    let total = 0;
    let applied = false;
    for (const { offsets, ignores } of lookups) {
      if (ignores && (ignores(left) || ignores(right))) continue;
      for (const sub of offsets) {
        // A subtable whose offsets run past the end of the table applies to no pair.
        const value = inRange(() => pairValue(v, sub, left, right, deltaOf));
        if (value !== null) { total += value; applied = true; break; }
      }
    }
    if (applied) return total;
  }
  return 0;
}

function tableView(v: DataView, name: string): DataView | null {
  const count = v.getUint16(4);
  for (let i = 0; i < count && 12 + (i + 1) * 16 <= v.byteLength; i++) {
    const rec = 12 + i * 16;
    if (tag(v, rec) !== name) continue;
    const offset = v.getUint32(rec + 8);
    const length = v.getUint32(rec + 12);
    return offset + length <= v.byteLength ? new DataView(v.buffer, v.byteOffset + offset, length) : null;
  }
  return null;
}
