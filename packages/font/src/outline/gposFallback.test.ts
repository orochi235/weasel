/** Which fonts take the legacy `kern` table, and which subtable of a lookup answers for a pair, over built GPOS tables. */
import { describe, expect, it } from 'vitest';
import { interBytes, withTable } from '../pbt.fixture';
import { kernTable } from './fontFiles.fixture';
import { pairPos, u16, u32 } from './gposTable.fixture';
import { createOpenTypeParser } from './opentypeParser';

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
 * A GPOS whose `latn` default LangSys names the first of two `kern` features, the second named by nothing. The first
 * lists `first`, the second lookup 0, which holds `subtable`; `variations` replaces the first by one listing none.
 */
function twoKernFeatures(first: number[], subtable: number[], variations: boolean): number[] {
  const scriptList = [...u16(1), 0x6c, 0x61, 0x74, 0x6e, ...u16(8), ...u16(4), ...u16(0), ...u16(0), ...u16(0xffff), ...u16(1), ...u16(0)];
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

  it('kerns nothing, by an unused kern feature or by the legacy table', async () => {
    expect(await kernsAV(twoKernFeatures([], sub, false))).toBe(0);
  });
});
