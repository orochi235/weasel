import { classOf, coverageIndex } from './gposPairValue.ts';
import { substitutionAt } from '../variation/featureSubstitution.ts';
import { inRange } from '../variation/inRange.ts';

interface FeatureLookups {
  sets: number[][] | null;
  disabledScripts: ReadonlySet<string>;
  scripts: readonly ScriptEntry[];
}

export function featureLookupSets(
  v: DataView, featureTag: string, coords: readonly number[] | undefined, spend: (steps: number) => void,
): FeatureLookups | undefined {
  const featureList = v.getUint16(6);
  const swaps = inRange(() => {
    const variations = v.getUint32(0) === 0x00010001 ? v.getUint32(10) : 0;
    return variations ? substitutionAt(v, variations, coords, spend)?.swaps : undefined;
  });
  const features = new Map<number, number[]>();
  const lookupsAt = new Map<number, number[]>();
  const featureCount = inRange(() => v.getUint16(featureList)) ?? 0;
  spend(featureCount);
  for (let i = 0; i < featureCount; i++) {
    inRange(() => {
      const rec = featureList + 2 + i * 6;
      if (tag(v, rec) !== featureTag) return;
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
      features.set(i, indexes);
    });
  }
  return features.size > 0 ? lookupIndexSets(v, features, spend) : undefined;
}

/**
 * The feature lookups each script's default LangSys applies, one sorted set per distinct LangSys, `latn`'s first and
 * then `DFLT`'s: a shaper applies one script's lookups, so the sets are alternatives rather than a sum. Text here
 * carries no language, so a language's LangSys, which a shaper applies only to text in that language, adds no set; a
 * script with no default LangSys takes one tagged `dflt`, as HarfBuzz does. A font whose ScriptList names no matching
 * feature in any LangSys has every matching feature's lookups taken as one set; one whose languages alone name one has
 * none. `null` when the features so chosen name no lookups: the feature is turned off.
 */
function lookupIndexSets(
  v: DataView, features: Map<number, number[]>, spend: (steps: number) => void,
): FeatureLookups {
  const scripts = scriptsOf(v, spend);
  const disabledScripts = new Set<string>();
  const result = (sets: number[][] | null): FeatureLookups => ({ sets, disabledScripts, scripts });
  const featuresAt = (at: number): number[] => inRange(() => {
    const indexes: number[] = [];
    const required = v.getUint16(at + 2);
    if (required !== 0xffff) indexes.push(required);
    const featureCount = v.getUint16(at + 4);
    if (at + 6 + featureCount * 2 > v.byteLength) return [];
    spend(featureCount);
    for (let k = 0; k < featureCount; k++) indexes.push(v.getUint16(at + 6 + k * 2));
    return indexes;
  }) ?? [];

  const sets: number[][] = [];
  const seen = new Set<string>();
  const langSysSeen = new Map<number, boolean>();
  let named = false;
  for (const { defaultAt, tags } of scripts) {
    if (defaultAt === null) continue;
    const disabled = langSysSeen.get(defaultAt);
    if (disabled !== undefined) {
      if (disabled) for (const name of tags) disabledScripts.add(name);
      continue;
    }
    const lookups = new Set<number>();
    const selected = featuresAt(defaultAt).filter((f) => features.has(f));
    if (selected.length > 0) named = true;
    for (const indexes of new Set(selected.map((f) => features.get(f)!))) {
      spend(indexes.length);
      for (const l of indexes) lookups.add(l);
    }
    const isDisabled = selected.length > 0 && lookups.size === 0;
    langSysSeen.set(defaultAt, isDisabled);
    if (isDisabled) for (const name of tags) disabledScripts.add(name);
    if (lookups.size === 0) continue;
    const set = [...lookups].sort((a, b) => a - b);
    const key = set.join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    sets.push(set);
  }
  if (sets.length > 0) return result(sets);
  if (named) return result(null);
  for (const { languagesAt } of scripts) {
    for (const at of languagesAt) {
      if (langSysSeen.has(at)) continue;
      langSysSeen.set(at, false);
      if (featuresAt(at).some((f) => features.has(f))) return result([]);
    }
  }
  const all = new Set<number>();
  for (const indexes of new Set(features.values())) for (const l of indexes) all.add(l);
  return result(all.size > 0 ? [[...all].sort((a, b) => a - b)] : null);
}

interface ScriptEntry {
  rank: number;
  tags: Set<string>;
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
        const name = tag(v, rec);
        const rank = rankOf(name);
        const known = scripts.get(script);
        if (known) {
          known.tags.add(name);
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
        scripts.set(script, { rank, tags: new Set([name]), defaultAt, languagesAt });
      });
    }
  });
  return [...scripts.values()].sort((a, b) => a.rank - b.rank);
}

/** One lookup's matching subtables, and the glyphs its flags have it pass over. */
export interface LayoutLookup {
  offsets: number[];
  ignores?: (glyph: number) => boolean;
}

/**
 * The readable subtables of the requested type of lookup `index`, extensions unwrapped. Indexes sharing one lookup share its
 * walk, kept in `walked` by the lookup's offset, and each walk is charged to `spend`.
 */
export function layoutSubtables(
  v: DataView, lookupList: number, index: number, walked: Map<number, LayoutLookup>, spend: (steps: number) => void,
  gdef: DataView | null, wanted: number, extension: number, readable: (v: DataView, sub: number, spend: (steps: number) => void) => boolean,
): LayoutLookup {
  let subtables: LayoutLookup = { offsets: [] };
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
      if (type === extension) {
        if (sub + 8 > v.byteLength || v.getUint16(sub) !== 1) continue;
        subType = v.getUint16(sub + 2);
        sub += v.getUint32(sub + 4);
      }
      if (subType === wanted && readable(v, sub, spend)) subtables.offsets.push(sub);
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

export function tag(v: DataView, at: number): string {
  return String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
}
