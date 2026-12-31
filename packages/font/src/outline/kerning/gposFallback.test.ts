/** Which fonts take the legacy `kern` table, and which subtable of a lookup answers for a pair, over built GPOS tables. */
import { describe, expect, it } from 'vitest';
import { interBytes, withTable } from '../../pbt.fixture';
import { kernTable } from '../fontFiles.fixture';
import { gposPairKerning } from './gposKerning';
import { pairValue } from './gposPairValue';
import { kernExtension, pairPos, sfntWithGpos, u16, u32 } from './gposTable.fixture';
import { createOpenTypeParser } from '../parsing/opentypeParser';

const KERN = [0x6b, 0x65, 0x72, 0x6e];
const [A, V] = [0x41, 0x56];
const parse = createOpenTypeParser();
const inter = (await parse(interBytes())).embedding!();
const [gidA, gidV] = [inter.glyphIndexOf(A)!, inter.glyphIndexOf(V)!];

/** The AV kerning, in font units, of Inter holding `gpos` and a legacy pair kerning AV by -77. A pair subtable kerning AV
 *  by -33 is the table right behind GPOS, where an offset past GPOS's end finds it. */
async function kernsAV(gpos: number[]): Promise<number> {
  const behind = withTable(interBytes(), 'GPOT', new Uint8Array(pairOf(gidA, gidV, -33)));
  const bytes = withTable(withTable(behind, 'GPOS', new Uint8Array(gpos)), 'kern', kernTable([[gidA, gidV, -77]]));
  const face = await parse(bytes);
  return Math.round(face.kernOf!(A, V) * face.unitsPerEm);
}

/** A PairPos format 1 subtable kerning `first` then `second` by `value`. */
function pairOf(first: number, second: number, value: number): number[] {
  const sub = pairPos(second, value);
  sub.splice(16, 2, ...u16(first));
  return sub;
}

/**
 * A GPOS whose `latn` default LangSys names the first of two `kern` features, the second named by DFLT if requested. The first
 * lists `first`, the second lookup 0, which holds `subtable`; `variations` replaces the first by one listing none.
 */
function twoKernFeatures(first: number[], subtable: number[], variations: boolean, dflt = false): number[] {
  const script = (feature: number) => [...u16(4), ...u16(0), ...u16(0), ...u16(0xffff), ...u16(1), ...u16(feature)];
  const latn = [0x6c, 0x61, 0x74, 0x6e];
  const scriptList = dflt
    ? [...u16(2), 0x44, 0x46, 0x4c, 0x54, ...u16(14), ...latn, ...u16(26), ...script(1), ...script(0)]
    : [...u16(1), ...latn, ...u16(8), ...script(0)];
  const firstFeature = [...u16(0), ...u16(first.length), ...first.flatMap(u16)];
  const featureList = [
    ...u16(2), ...KERN, ...u16(14), ...KERN, ...u16(14 + firstFeature.length),
    ...firstFeature, ...u16(0), ...u16(1), ...u16(0),
  ];
  const lookupList = [...u16(1), ...u16(4), ...u16(2), ...u16(0), ...u16(1), ...u16(8), ...subtable];
  const header = variations ? 14 : 10;
  const featuresAt = header + scriptList.length;
  const lookupsAt = featuresAt + featureList.length;
  const varied = [
    ...u32(0x00010000), ...u32(1), ...u32(16), ...u32(18),
    ...u16(0),
    ...u32(0x00010000), ...u16(1), ...u16(0), ...u32(12), ...u16(0), ...u16(0),
  ];
  return [
    ...u32(variations ? 0x00010001 : 0x00010000), ...u16(header), ...u16(featuresAt), ...u16(lookupsAt),
    ...(variations ? u32(lookupsAt + lookupList.length) : []),
    ...scriptList, ...featureList, ...lookupList, ...(variations ? varied : []),
  ];
}

describe('a default LangSys whose kern feature lists no lookups', () => {
  const sub = pairOf(gidA, gidV, -50);

  it('kerns by the lookups the feature lists until a feature variation empties it', async () => {
    expect(await kernsAV(twoKernFeatures([0], sub, false))).toBe(-50);
    expect(await kernsAV(twoKernFeatures([0], sub, true))).toBe(0);
  });

  it('disables Latin pairs at the varied instance while keeping DFLT kerning for Cyrillic', () => {
    const bytes = sfntWithGpos(twoKernFeatures([0], pairPos(2, -50), true, true));
    const kern = gposPairKerning(bytes)!;
    expect(kern(1, 2, 0x410, 0x412)).toBe(-50);
    expect(kern(1, 2, A, V)).toBe(0);
    expect(kern(1, 2, 0x28, V)).toBe(0);
    expect(kern(1, 2, 0x28, 0x29)).toBe(-50);
  });

  it('kerns nothing, by an unused kern feature or by the legacy table', async () => {
    expect(await kernsAV(twoKernFeatures([], sub, false))).toBe(0);
  });
});

/** A GPOS whose `kern` feature names one lookup of `type` holding `subtables`, each at the next offset. */
function lookupOf(type: number, subtables: number[][]): number[] {
  let at = 6 + subtables.length * 2;
  const offsets = subtables.map((s) => { const here = at; at += s.length; return here; });
  return [
    ...u32(0x00010000), ...u16(0), ...u16(10), ...u16(24),
    ...u16(1), ...KERN, ...u16(8), ...u16(0), ...u16(1), ...u16(0),
    ...u16(1), ...u16(4),
    ...u16(type), ...u16(0), ...u16(subtables.length), ...offsets.flatMap(u16), ...subtables.flat(),
  ];
}

describe('a kern lookup with a subtable that cannot be read', () => {
  const extension = (offset: number) => [...u16(1), ...u16(2), ...u32(offset)];

  it('leaves kerning to the legacy table when it is the only one', async () => {
    // 44 bytes, so its target is the table behind.
    expect(await kernsAV(kernExtension(8))).toBe(-77);
  });

  it('kerns by a later subtable that can be read', async () => {
    const build = (past: number) => [...lookupOf(9, [extension(past), extension(8)]), ...pairOf(gidA, gidV, -50), ...u16(0)];
    const at = 38;
    const { length } = build(0);
    expect(length % 4).toBe(0);
    expect(await kernsAV(build(length - at))).toBe(-50);
  });

  it('skips an unsupported extension format', () => {
    const unsupported = [...u16(2), ...u16(2), ...u32(8), ...pairPos(2, -50)];
    expect(gposPairKerning(sfntWithGpos(lookupOf(9, [unsupported])))).toBeNull();
  });

  it('keeps complete pairs before a cut PairSet record', () => {
    const sub = pairPos(2, -50);
    sub.splice(18, 2, ...u16(3));
    expect(gposPairKerning(sfntWithGpos(lookupOf(2, [sub])))?.(1, 2)).toBe(-50);
  });

  it.each([
    ['its header', (s: number[]) => s.slice(0, 8)],
    ['its PairSet offsets', (s: number[]) => [...s.slice(0, 8), ...u16(200), ...s.slice(10)]],
    ['its PairSet target', (s: number[]) => [...s.slice(0, 10), ...u16(200), ...s.slice(12)]],
    ['its coverage glyph array', (s: number[]) => [...s.slice(0, 14), ...u16(200), ...s.slice(16)]],
    ['its coverage', (s: number[]) => [...s.slice(0, 2), ...u16(0x1000), ...s.slice(4)]],
    ['a format it does not have', (s: number[]) => [...u16(3), ...s.slice(2)]],
  ])('answers null for a font whose one pair subtable is cut short in %s', (_what, damage) => {
    expect(gposPairKerning(sfntWithGpos(lookupOf(2, [pairPos(2, -50)])))?.(1, 2)).toBe(-50);
    expect(gposPairKerning(sfntWithGpos(lookupOf(2, [damage(pairPos(2, -50))])))).toBeNull();
  });
});

describe('a pair subtable whose record for the pair lies past the end of the table', () => {
  // XPlacement alone, so the record holds no advance to read.
  const pairs = [
    ...u16(1), ...u16(12), ...u16(1), ...u16(0), ...u16(1), ...u16(18),
    ...u16(1), ...u16(1), ...u16(1), ...u16(1), ...u16(2), ...u16(5),
  ];
  /** Glyph 1 in class `row` and glyph 2 in class 0, of a one-column matrix. */
  const classes = (row: number, rows: number) => [
    ...u16(2), ...u16(18), ...u16(1), ...u16(0), ...u16(24), ...u16(32), ...u16(rows), ...u16(1),
    ...u16(5), ...u16(1), ...u16(1), ...u16(1), ...u16(1), ...u16(1), ...u16(1), ...u16(row), ...u16(1), ...u16(9), ...u16(0),
  ];
  const valueIn = (bytes: number[]) => pairValue(new DataView(new Uint8Array(bytes).buffer), 0, 1, 2, null);

  it.each([
    ['a pair list', pairs, pairs.slice(0, -2)],
    ['a class matrix', classes(1, 2), classes(900, 1000)],
  ])('does not apply, where one holding the whole record in %s does', (_what, whole, cut) => {
    expect(valueIn(whole)).toBe(0);
    expect(valueIn(cut)).toBeNull();
  });

  it('leaves the pair to the lookup\'s next subtable', () => {
    const next = pairPos(2, -50);
    const kern = (sub: number[]) => gposPairKerning(sfntWithGpos(lookupOf(2, [sub, next])))!(1, 2);
    expect(kern(pairs)).toBe(0);
    expect(kern(classes(900, 1000))).toBe(-50);
    // The cut pair list is the font's last bytes, so its lookup's second offset points back at the valid one.
    const gpos = lookupOf(2, [next, pairs.slice(0, -2)]);
    gpos.splice(34, 4, ...gpos.slice(36, 38), ...gpos.slice(34, 36));
    expect(gposPairKerning(sfntWithGpos(gpos))!(1, 2)).toBe(-50);
  });
});
