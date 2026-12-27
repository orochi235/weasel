import { classOf, coverageIndex, isPairPos, pairValue } from './gposPairValue.ts';
import { substitutionAt } from './variation/featureSubstitution.ts';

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
export type PairKerning = (left: number, right: number) => number;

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
  const featureList = v.getUint16(6);
  const lookupList = v.getUint16(8);
  const spend = workBudget(sfnt.byteLength);
  const swaps = inRange(() => {
    const variations = v.getUint32(0) === 0x00010001 ? v.getUint32(10) : 0;
    return variations ? substitutionAt(v, variations, coords, spend)?.swaps : undefined;
  });
  const kernLookups = new Map<number, number[]>();
  const lookupsAt = new Map<number, number[]>();
  const featureCount = inRange(() => v.getUint16(featureList)) ?? 0;
  for (let i = 0; i < featureCount; i++) {
    inRange(() => {
      const rec = featureList + 2 + i * 6;
      if (tag(v, rec) !== 'kern') return;
      const feature = swaps?.get(i) ?? featureList + v.getUint16(rec + 4);
      let indexes = lookupsAt.get(feature);
      if (!indexes) {
        const count = v.getUint16(feature + 2);
        if (feature + 4 + count * 2 > v.byteLength) return;
        spend(count);
        indexes = [];
        for (let j = 0; j < count; j++) indexes.push(v.getUint16(feature + 4 + j * 2));
        lookupsAt.set(feature, indexes);
      }
      kernLookups.set(i, indexes);
    });
  }
  if (kernLookups.size === 0) return null;

  const gdef = tableView(sfnt, 'GDEF');
  const subtablesOf = new Map<number, PairLookup>();
  const subtablesAt = new Map<number, PairLookup>();
  const lookupSets: PairLookup[][] = [];
  const indexSets = lookupIndexSets(v, kernLookups, spend);
  if (!indexSets) return () => 0;
  for (const indexes of indexSets) {
    const set: PairLookup[] = [];
    for (const index of indexes) {
      if (!subtablesOf.has(index)) subtablesOf.set(index, pairSubtables(v, lookupList, index, subtablesAt, spend, gdef));
      const subtables = subtablesOf.get(index)!;
      spend(subtables.offsets.length);
      if (subtables.offsets.length > 0) set.push(subtables);
    }
    if (set.length > 0) lookupSets.push(set);
  }
  if (lookupSets.length === 0) return null;

  const memo = new Map<number, number>();
  return (left, right) => {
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

/**
 * The `kern` lookups each script's default LangSys applies, one sorted set per distinct LangSys, `latn`'s first and
 * then `DFLT`'s: a shaper applies one script's lookups, so the sets are alternatives rather than a sum. Text here
 * carries no language, so a language's LangSys, which a shaper applies only to text in that language, adds no set; a
 * script with no default LangSys takes one tagged `dflt`, as HarfBuzz does. A font whose ScriptList names no `kern`
 * feature in any LangSys has every `kern` feature's lookups taken as one set; one whose languages alone name one has
 * none. `null` when the `kern` features so chosen name no lookups: kerning is turned off.
 */
function lookupIndexSets(
  v: DataView, kernLookups: Map<number, number[]>, spend: (steps: number) => void,
): number[][] | null {
  const scripts = scriptsOf(v, spend);
  const featuresAt = (at: number): number[] => inRange(() => {
    const features: number[] = [];
    const required = v.getUint16(at + 2);
    if (required !== 0xffff) features.push(required);
    const featureCount = v.getUint16(at + 4);
    if (at + 6 + featureCount * 2 > v.byteLength) return [];
    spend(featureCount);
    for (let k = 0; k < featureCount; k++) features.push(v.getUint16(at + 6 + k * 2));
    return features;
  }) ?? [];

  const sets: number[][] = [];
  const seen = new Set<string>();
  const langSysSeen = new Set<number>();
  let named = false;
  for (const { defaultAt } of scripts) {
    if (defaultAt === null || langSysSeen.has(defaultAt)) continue;
    langSysSeen.add(defaultAt);
    const lookups = new Set<number>();
    const kernFeatures = featuresAt(defaultAt).filter((f) => kernLookups.has(f));
    if (kernFeatures.length > 0) named = true;
    for (const indexes of new Set(kernFeatures.map((f) => kernLookups.get(f)!))) {
      spend(indexes.length);
      for (const l of indexes) lookups.add(l);
    }
    if (lookups.size === 0) continue;
    const set = [...lookups].sort((a, b) => a - b);
    const key = set.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    sets.push(set);
  }
  if (sets.length > 0) return sets;
  if (named) return null;
  for (const { languagesAt } of scripts) {
    for (const at of languagesAt) {
      if (langSysSeen.has(at)) continue;
      langSysSeen.add(at);
      if (featuresAt(at).some((f) => kernLookups.has(f))) return [];
    }
  }
  const all = new Set<number>();
  for (const indexes of new Set(kernLookups.values())) for (const l of indexes) all.add(l);
  return all.size > 0 ? [[...all].sort((a, b) => a - b)] : null;
}

interface ScriptEntry {
  rank: number;
  /** The LangSys text in no particular language takes, or `null` when the script has none. */
  defaultAt: number | null;
  languagesAt: number[];
}

/**
 * The ScriptList's Script tables, `latn` first and then `DFLT`, one entry per table however many records name it,
 * ranked by the best tag among them.
 */
function scriptsOf(v: DataView, spend: (steps: number) => void): ScriptEntry[] {
  const scripts = new Map<number, ScriptEntry>();
  const rankOf = (t: string): number => (t === 'latn' ? 0 : t === 'DFLT' ? 1 : 2);
  inRange(() => {
    const scriptList = v.getUint16(4);
    if (scriptList === 0) return;
    const count = v.getUint16(scriptList);
    for (let i = 0; i < count; i++) {
      inRange(() => {
        const rec = scriptList + 2 + i * 6;
        const script = scriptList + v.getUint16(rec + 4);
        const rank = rankOf(tag(v, rec));
        const known = scripts.get(script);
        if (known) {
          known.rank = Math.min(known.rank, rank);
          return;
        }
        const defaultOffset = v.getUint16(script);
        let defaultAt = defaultOffset !== 0 ? script + defaultOffset : null;
        const languagesAt: number[] = [];
        const langSysCount = v.getUint16(script + 2);
        if (script + 4 + langSysCount * 6 > v.byteLength) return;
        spend(langSysCount);
        for (let j = 0; j < langSysCount; j++) {
          const langSysRec = script + 4 + j * 6;
          const at = script + v.getUint16(langSysRec + 4);
          if (defaultAt === null && tag(v, langSysRec) === 'dflt') defaultAt = at;
          else languagesAt.push(at);
        }
        scripts.set(script, { rank, defaultAt, languagesAt });
      });
    }
  });
  return [...scripts.values()].sort((a, b) => a.rank - b.rank);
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

/** One lookup's pair subtables, and the glyphs its flags have it pass over. */
interface PairLookup {
  offsets: number[];
  ignores?: (glyph: number) => boolean;
}

/**
 * The readable PairPos subtables of lookup `index`, extensions unwrapped. Indexes sharing one lookup share its
 * walk, kept in `walked` by the lookup's offset, and each walk is charged to `spend`.
 */
function pairSubtables(
  v: DataView, lookupList: number, index: number, walked: Map<number, PairLookup>, spend: (steps: number) => void,
  gdef: DataView | null,
): PairLookup {
  let subtables: PairLookup = { offsets: [] };
  inRange(() => {
    if (index >= v.getUint16(lookupList)) return;
    const lookup = lookupList + v.getUint16(lookupList + 2 + index * 2);
    const known = walked.get(lookup);
    if (known) { subtables = known; return; }
    walked.set(lookup, subtables);
    const type = v.getUint16(lookup);
    const count = v.getUint16(lookup + 4);
    if (lookup + 6 + count * 2 > v.byteLength) return;
    spend(count);
    const flags = v.getUint16(lookup + 2);
    if (gdef && (flags & 0xff1e)) {
      const markSet = flags & 0x10 ? v.getUint16(lookup + 6 + count * 2) : null;
      const ignores = lookupFilter(gdef, flags, markSet);
      if (ignores) subtables.ignores = ignores;
    }
    for (let j = 0; j < count; j++) {
      let sub = lookup + v.getUint16(lookup + 6 + j * 2);
      let subType = type;
      // opentype.js reads no extension's header, so a font it accepts can point one past its end.
      if (type === 9) {
        if (sub + 8 > v.byteLength) continue;
        subType = v.getUint16(sub + 2);
        sub += v.getUint32(sub + 4);
      }
      if (subType === 2 && isPairPos(v, sub)) subtables.offsets.push(sub);
    }
  });
  return subtables;
}

function lookupFilter(gdef: DataView, flags: number, markSet: number | null): ((glyph: number) => boolean) | null {
  const glyphClasses = inRange(() => gdef.getUint16(4));
  if (!glyphClasses) return null;
  const markClasses = inRange(() => gdef.getUint16(10)) ?? 0;
  const markCoverage = markSet === null ? null : inRange(() => {
    if (gdef.getUint32(0) < 0x00010002) return null;
    const sets = gdef.getUint16(12);
    if (!sets || gdef.getUint16(sets) !== 1 || markSet >= gdef.getUint16(sets + 2)) return null;
    const offset = gdef.getUint32(sets + 4 + markSet * 4);
    return offset ? sets + offset : null;
  });
  return (glyph) => inRange(() => {
    const kind = classOf(gdef, glyphClasses, glyph);
    if (kind < 1 || kind > 3) return false;
    if (flags & (1 << kind)) return true;
    if (kind !== 3) return false;
    if (markSet !== null) return markCoverage === null || coverageIndex(gdef, markCoverage, glyph) < 0;
    const attachment = flags >>> 8;
    return attachment !== 0 && (!markClasses || classOf(gdef, markClasses, glyph) !== attachment);
  }) ?? false;
}

/** The pair's kerning under the first lookup set that kerns it: each of its lookups' first applying subtable, summed. */
function pairKerning(
  v: DataView, lookupSets: readonly (readonly PairLookup[])[], left: number, right: number, deltaOf: ValueDelta | null,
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

function tag(v: DataView, at: number): string {
  return String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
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

/** `read()`, or null when it reads past the end of the table. */
function inRange<T>(read: () => T): T | null {
  try {
    return read();
  } catch (err) {
    if (err instanceof RangeError) return null;
    throw err;
  }
}
