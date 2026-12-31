/**
 * A named instance of a variable font, held to the static font fontTools' `varLib.instancer` cuts at its coordinates.
 * `packages/font/scripts/gen-variable-fixture.py` writes both, so no expected value here comes from this package.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as opentype from 'opentype.js';
import { describe, expect, it } from 'vitest';
import { tablesOf, withTable } from '../../pbt.fixture';
import { createOpenTypeParser, openTypeModuleOf } from './opentypeParser';
import type { OutlineFace } from './OutlineFace';
import { decodeName, nameRecords } from '../container/nameTable';
import { postScriptNameOf, tableOf } from '../container/sfnt';
import { longMetrics } from '../variation/advances';
import { openInstance } from '../variation/fontInstance';
import { staticFont } from '../variation/staticFont';

const fixture = (name: string): ArrayBuffer => {
  const buf = readFileSync(resolve(import.meta.dirname, '../__fixtures__', name));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
};

const COORDINATES = {
  Bold: { wght: 700, wdth: 100 },
  ThinNarrow: { wght: 100, wdth: 75 },
  BlackCondensed: { wght: 850, wdth: 80 },
  LightWide: { wght: 250, wdth: 117 },
};
const INSTANCES = ['Bold', 'ThinNarrow', 'BlackCondensed', 'LightWide'] as const;
const code = (c: string): number => c.codePointAt(0)!;
const numbersOf = (d: string): number[] => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const CHARS = [...' AVTo.´Á\u1d1b/'];

const instanced = async (style: string): Promise<OutlineFace> => createOpenTypeParser()(fixture(`instance-${style}.ttf`));
const named = async (style: string, file = 'variable.ttf'): Promise<OutlineFace> =>
  createOpenTypeParser(`WeaselFixture-${style}`)(fixture(file));

/** What `of` answers for each key, in whole font units. */
const units = (keys: readonly string[], of: (key: string) => number): Record<string, number> =>
  Object.fromEntries(keys.map((k) => [k, Math.round(of(k) * 1e6) / 1e3]));

const advancesOf = (face: OutlineFace) => units(CHARS, (c) => face.advanceOf(c.codePointAt(0)!)!);

const PAIRS = CHARS.flatMap((l) => CHARS.map((r) => l + r));
const kerningOf = (face: OutlineFace) =>
  units(PAIRS, (pair) => face.kernOf(pair.codePointAt(0)!, pair.codePointAt(pair.length - 1)!));

describe.each(INSTANCES)('the %s instance', (style) => {
  it('kerns each pair as the font cut at its coordinates does', async () => {
    const [face, cut, standard] = [await named(style), await instanced(style), await named('Regular')];
    expect(kerningOf(face)).toEqual(kerningOf(cut));
    // By glyph, by class, and a pair the default instance does not kern at all.
    for (const pair of ['AV', 'To', 'AT']) expect(kerningOf(face)[pair]).not.toBe(kerningOf(standard)[pair]);
  });

  it.each(['variable.ttf', 'variable-no-hvar.ttf'])('advances each glyph of %s as the cut font does', async (file) => {
    const [face, cut, standard] = [await named(style, file), await instanced(style), await named('Regular', file)];
    expect(advancesOf(face)).toEqual(advancesOf(cut));
    for (const c of ['A', ' ', 'Á']) expect(advancesOf(face)[c]).not.toBe(advancesOf(standard)[c]);
  });
});

const outlinesOf = (face: OutlineFace) => Object.fromEntries(CHARS.map((c) => [c, face.glyphD(c.codePointAt(0)!)]));

describe.each(INSTANCES)('the %s instance\'s glyphs', (style) => {
  it('are drawn as the cut font\'s are, composites included', async () => {
    const [face, cut, standard] = [await named(style), await instanced(style), await named('Regular')];
    expect(outlinesOf(face)).toEqual(outlinesOf(cut));
    for (const c of ['A', 'o', 'Á', '/']) expect(outlinesOf(face)[c]).not.toBe(outlinesOf(standard)[c]);
  });
});

/** A 16-bit field of a font's table. */
const field = (bytes: ArrayBuffer, tag: string, at: number): number =>
  new DataView(bytes).getInt16(tablesOf(bytes).find((t) => t.tag === tag)!.offset + at);

describe.each(INSTANCES)('the %s instance\'s line', (style) => {
  it('is as tall, and its rules, scripts and letters as high, as the cut font\'s', async () => {
    const [face, cut, standard] = [await named(style), await instanced(style), await named('Regular')];
    expect(face.ascender).toBe(cut.ascender);
    expect(face.faceMetrics).toEqual(cut.faceMetrics);
    expect(face.ascender).not.toBe(standard.ascender);
    expect(face.faceMetrics!.descent).not.toBe(standard.faceMetrics!.descent);
  });

  it('has the cut font\'s line gap', () => {
    const variable = fixture('variable.ttf');
    const { wght, wdth } = COORDINATES[style];
    const gap = openInstance(variable, { wght, wdth }, `WeaselFixture-${style}`).metrics.find((m) => m.name === 'sTypoLineGap')!;
    expect(gap.delta).not.toBe(0);
    expect(field(variable, 'OS/2', gap.at) + gap.delta).toBe(field(fixture(`instance-${style}.ttf`), 'OS/2', gap.at));
  });
});

/** The first of the fixture's composite glyphs, its last three. */
const FIRST_COMPOSITE = 8;

/** Each feature of a font's `GSUB` that applies a lookup, with the lookups. */
function featuresOf(bytes: ArrayBuffer): [string, number[]][] {
  const { offset, length } = tablesOf(bytes).find((t) => t.tag === 'GSUB')!;
  const v = new DataView(bytes, offset, length);
  const list = v.getUint16(6);
  return Array.from({ length: v.getUint16(list) }, (_, i) => {
    const at = list + v.getUint16(list + 2 + i * 6 + 4);
    const tag = String.fromCharCode(...new Uint8Array(bytes, offset + list + 2 + i * 6, 4));
    return [tag, Array.from({ length: v.getUint16(at + 2) }, (_lookup, k) => v.getUint16(at + 4 + k * 2))] as [string, number[]];
  }).filter(([, lookups]) => lookups.length > 0);
}

/** Every table of a font, as hex by tag. */
const tableHex = (bytes: ArrayBuffer): Record<string, string> => Object.fromEntries(tablesOf(bytes).map((t) =>
  [t.tag, Array.from(new Uint8Array(bytes, t.offset, t.length), (b) => b.toString(16).padStart(2, '0')).join('')]));

describe.each(INSTANCES)('the font the %s instance embeds', (style) => {
  const embedded = async (file = 'variable.ttf') => (await named(style, file)).embedding!();

  it.each(['variable.ttf', 'variable-no-hvar.ttf'])('is %s cut to that instance, read back as a static font', async (file) => {
    const { sfnt } = await embedded(file);
    const [face, cut] = [await createOpenTypeParser()(sfnt), await instanced(style)];
    expect(outlinesOf(face)).toEqual(outlinesOf(cut));
    expect(advancesOf(face)).toEqual(advancesOf(cut));
    expect(kerningOf(face)).toEqual(kerningOf(cut));
    expect(face.faceMetrics).toEqual(cut.faceMetrics);
    expect(postScriptNameOf(sfnt)).toBe(`WeaselFixture-${style}`);
  });

  it('holds the cut font\'s metrics, control values and line fields, and no variation table', async () => {
    const { sfnt } = await embedded();
    const ours = tableHex(sfnt);
    const expected = fixture(`instance-${style}.ttf`);
    const theirs = tableHex(expected);
    for (const [tag, header] of [['hmtx', 'hhea'], ['vmtx', 'vhea']] as const) {
      const [metricOf, cutMetricOf] = [sfnt, expected].map((b) => longMetrics(b, tag, header)!);
      for (let gid = 0; gid < 11; gid++) {
        const [metric, cut] = [metricOf!(gid)!, cutMetricOf!(gid)!];
        expect(metric.advance).toBe(cut.advance);
        // fontTools takes the box of a composite before it rounds the offsets it writes, so it can be a unit off.
        expect(Math.abs(metric.bearing - cut.bearing)).toBeLessThanOrEqual(gid < FIRST_COMPOSITE ? 0 : 1);
      }
    }
    for (const tag of ['cmap', 'cvt ', 'post', 'maxp']) expect([tag, ours[tag]]).toEqual([tag, theirs[tag]]);
    const os2Fields = (hex: string) => hex.slice(0, 124) + hex.slice(128);
    expect(os2Fields(ours['OS/2']!)).toBe(os2Fields(theirs['OS/2']!));
    expect(field(sfnt, 'OS/2', 62) & ~0x61).toBe(field(expected, 'OS/2', 62) & ~0x61);
    expect(Object.keys(ours).sort()).toEqual(Object.keys(theirs).filter((tag) => tag !== 'STAT').sort());
  });

  it('applies the features the cut font does', async () => {
    const cut = featuresOf(fixture(`instance-${style}.ttf`));
    expect(featuresOf((await embedded()).sfnt)).toEqual(cut);
    // The fixture swaps a glyph from halfway up the weight axis on.
    expect(cut).toEqual(style === 'Bold' || style === 'BlackCondensed' ? [['rvrn', [0]]] : []);
  });

  it('states the instance\'s own box, heights and advances', async () => {
    const face = await named(style);
    const e = face.embedding!();
    const cut = (await instanced(style)).embedding!();
    expect(e).toMatchObject({
      postScriptName: `WeaselFixture-${style}`, outlines: 'truetype', embeddable: true,
      ascent: cut.ascent, descent: cut.descent, capHeight: cut.capHeight,
    });
    e.bbox.forEach((side, i) => expect(Math.abs(side - cut.bbox[i]!)).toBeLessThanOrEqual(1));
    const gid = e.glyphIndexOf(0xc1)!;
    expect(e.advanceOfGlyph(gid)).toBe(cut.advanceOfGlyph(gid));
  });
});

describe('an instance of a font with CFF2 outlines', () => {
  const face = (parsed?: Parameters<typeof createOpenTypeParser>[1], style = 'BlackCondensed') =>
    createOpenTypeParser(`WeaselFixtureCFF-${style}`, parsed)(fixture('variable-cff2.otf'));

  it('is drawn, spaced and kerned as the cut font, and has no embedding', async () => {
    const ours = await face();
    const cut = JSON.parse(readFileSync(resolve(import.meta.dirname, '../__fixtures__/instance-cff2-BlackCondensed.json'), 'utf8')) as {
      glyphs: Record<string, { advance: number; points: [number, number][] }>; kernAV: number;
    };
    for (const [c, { advance, points }] of Object.entries(cut.glyphs)) {
      expect(ours.advanceOf(code(c))! * 1000).toBeCloseTo(advance, 6);
      const drawn = numbersOf(ours.glyphD(code(c))!).map((n, i) => (i % 2 ? -n : n) * 1000);
      // opentype.js blends a charstring's steps unrounded, where the cut font's are whole.
      points.flat().forEach((n, i) => expect(Math.abs(drawn[i]! - n)).toBeLessThanOrEqual(2));
    }
    expect(ours.kernOf(code('A'), code('V')) * 1000).toBeCloseTo(cut.kernAV, 6);
    expect(ours.embedding).toBeUndefined();
  });

  it('leaves no trace on another face of the same parsed font', async () => {
    const parsed = openTypeModuleOf(opentype).parse(fixture('variable-cff2.otf'));
    const standard = await face(parsed, 'Regular');
    const before = standard.advanceOf(code('A'));
    expect((await face(parsed)).glyphD(code('A'))).toBeTruthy();
    expect(standard.advanceOf(code('A'))).toBe(before);
  });
});

describe.each([['glyf', 'variable.ttf', 'WeaselFixture'], ['CFF2', 'variable-cff2.otf', 'WeaselFixtureCFF']])(
  'the default instance of a %s font, asked for by its macOS name', (_kind, file, family) => {
    const [stored, alias] = [`${family}-Regular`, `${family}-Regular_Regular`];
    const open = (name: string, bytes = fixture(file)) => createOpenTypeParser(name)(bytes);

    it('embeds the font as stored, under its own name', async () => {
      const [a, b] = [(await open(alias)).embedding!(), (await open(stored)).embedding!()];
      expect(a.postScriptName).toBe(stored);
      expect(new Uint8Array(a.sfnt)).toEqual(new Uint8Array(b.sfnt));
    });

    it('kerns as the stored font does, past a GDEF region that applies at every coordinate', async () => {
      const bytes = damaged('GDEF', (t) => {
        const regions = t.getUint32(14) + t.getUint32(t.getUint32(14) + 2);
        const stops = t.getUint16(regions) * t.getUint16(regions + 2) * 3;
        for (let i = 0; i < stops; i++) t.setInt16(regions + 4 + i * 2, 0);
      }, file);
      expect(kerningOf(await open(alias, bytes))).toEqual(kerningOf(await open(stored, bytes)));
      expect(kerningOf(await open(alias, bytes)).AV).toBe(-53);
    });
  });

/** The variable font with the bytes of table `tag` edited by `edit`. */
function damaged(tag: string, edit: (table: DataView) => void, file = 'variable.ttf'): ArrayBuffer {
  const bytes = fixture(file);
  const at = tablesOf(bytes).find((t) => t.tag === tag)!;
  edit(new DataView(bytes, at.offset, at.length));
  return bytes;
}

const u16 = (n: number): number[] => [(n >> 8) & 255, n & 255];
const u32 = (n: number): number[] => [...u16(n >>> 16), ...u16(n)];

/** The variable font with every GPOS feature emptied from halfway up the weight axis on. */
function withoutHeavyKerning(): ArrayBuffer {
  const bytes = fixture('variable.ttf');
  const { offset, length } = tablesOf(bytes).find((t) => t.tag === 'GPOS')!;
  const gpos = new DataView(bytes, offset, length);
  const features = gpos.getUint16(gpos.getUint16(6));
  const substitutions = 6 + features * 6;
  return withTable(bytes, 'GPOS', new Uint8Array([
    // Version 1.1, whose header is the 4 bytes of its last field longer.
    ...u32(0x00010001), ...[4, 6, 8].flatMap((at) => u16(gpos.getUint16(at) + 4)), ...u32(length + 4),
    ...new Uint8Array(bytes, offset + 10, length - 10),
    // One record: a condition set 16 bytes on, and the substitutions 30 on.
    ...u32(0x00010000), ...u32(1), ...u32(16), ...u32(30),
    ...u16(1), ...u32(6), ...u16(1), ...u16(0), ...u16(0x2000), ...u16(0x4000),
    ...u32(0x00010000), ...u16(features),
    ...Array.from({ length: features }, (_, i) => [...u16(i), ...u32(substitutions)]).flat(),
    ...u16(0), ...u16(0),
  ]));
}

describe('an instance whose GPOS substitutes its pair kerning away', () => {
  const kernAV = async (style: string, bytes: ArrayBuffer) =>
    Math.round((await createOpenTypeParser(`WeaselFixture-${style}`)(bytes)).kernOf(code('A'), code('V')) * 1000);

  it('kerns nothing, where the default instance kerns', async () => {
    expect(await kernAV('Regular', withoutHeavyKerning())).toBe(-53);
    expect(await kernAV('Bold', withoutHeavyKerning())).toBe(0);
  });

  it('leaves the legacy kern table unread, since its kern feature is there and names no lookups', async () => {
    const { glyphIndexOf } = (await named('Regular')).embedding!();
    const pair = [glyphIndexOf(code('A'))!, glyphIndexOf(code('V'))!, -11].flatMap(u16);
    const table = [...u16(0), ...u16(1), ...u16(0), ...u16(20), ...u16(1), ...u16(1), ...u16(6), ...u16(0), ...u16(0), ...pair];
    const bytes = withTable(withoutHeavyKerning(), 'kern', new Uint8Array(table));
    expect(await kernAV('Regular', bytes)).toBe(-53);
    expect(await kernAV('Bold', bytes)).toBe(0);
  });
});

describe('an instance whose variation tables are damaged', () => {
  const bold = (bytes: ArrayBuffer) => createOpenTypeParser('WeaselFixture-Bold')(bytes);
  // GSUB is whole, so Bold still sets its period as the accent, which the default instance does not.
  const unswapped = <T>(of: Record<string, T>): Record<string, T> =>
    Object.fromEntries(Object.entries(of).filter(([key]) => !key.includes('.')));

  it('kerns as the default instance when GDEF\'s variation store lies past the table', async () => {
    const face = await bold(damaged('GDEF', (t) => t.setUint32(14, 0xffffff00)));
    expect(unswapped(kerningOf(face))).toEqual(unswapped(kerningOf(await named('Regular'))));
  });

  it('sets its line as the default instance when MVAR\'s variation store lies past the table', async () => {
    const face = await bold(damaged('MVAR', (t) => t.setUint16(10, 0xfff0)));
    expect(face.faceMetrics).toEqual((await named('Regular')).faceMetrics);
  });

  it('draws and spaces as the default instance when gvar is cut short and HVAR is gone', async () => {
    const face = await bold(damaged('gvar', (t) => t.setUint32(16, 0xffffff00), 'variable-no-hvar.ttf'));
    const standard = await named('Regular');
    expect(unswapped(outlinesOf(face))).toEqual(unswapped(outlinesOf(standard)));
    expect(unswapped(advancesOf(face))).toEqual(unswapped(advancesOf(standard)));
  });

  it('spaces by gvar when HVAR cannot be read', async () => {
    const face = await bold(damaged('HVAR', (t) => t.setUint32(4, 0xffffff00)));
    expect(advancesOf(face)).toEqual(advancesOf(await named('Bold')));
  });

  it('spaces by gvar when the HVAR advance map is truncated', async () => {
    const face = await bold(damaged('HVAR', (t) => t.setUint32(8, t.byteLength - 1)));
    expect(advancesOf(face)).toEqual(advancesOf(await named('Bold')));
  });

  it('loads, its axes unbent, when avar counts the wrong number of them', async () => {
    const face = await bold(damaged('avar', (t) => t.setUint16(6, 9)));
    expect(advancesOf(face).A).toBeGreaterThan(advancesOf(await named('Regular')).A!);
  });

  it('kerns as the default instance when the store states another number of axes', async () => {
    const face = await bold(damaged('GDEF', (t) => {
      const store = t.getUint32(14);
      t.setUint16(store + t.getUint32(store + 2), 3);
    }));
    expect(unswapped(kerningOf(face))).toEqual(unswapped(kerningOf(await named('Regular'))));
  });
});

describe.each(INSTANCES)('the %s instance\'s required substitutions', (style) => {
  // The fixture's rvrn sets the period as the acute accent from halfway up the weight axis on.
  const swapped = style === 'Bold' || style === 'BlackCondensed';

  it('draw, space and kern a character by the glyph rvrn puts in its place, as the cut font does', async () => {
    const [face, cut] = [await named(style), await instanced(style)];
    const [period, acute] = [code('.'), code('\u00b4')];
    expect(face.glyphD(period) === face.glyphD(acute)).toBe(swapped);
    expect(face.advanceOf(period) === face.advanceOf(acute)).toBe(swapped);
    expect(face.glyphD(period)).toBe(cut.glyphD(period));
    expect(face.advanceOf(period)).toBe(cut.advanceOf(period));
    for (const c of CHARS) expect(face.kernOf(c.codePointAt(0)!, period)).toBe(cut.kernOf(c.codePointAt(0)!, period));
    const e = face.embedding!();
    expect(e.glyphIndexOf(period) === e.glyphIndexOf(acute)).toBe(swapped);
  });
});

describe('the stored default instance\'s required substitutions', () => {
  it('leave the period its own glyph, where rvrn applies only from halfway up the weight axis', async () => {
    const face = await createOpenTypeParser()(fixture('variable.ttf'));
    expect(face.glyphD(code('.'))).not.toBe(face.glyphD(code('\u00b4')));
  });
});

it('settles shared variable color paints when exporting an instance', () => {
  const color = new Uint8Array(98);
  const v = new DataView(color.buffer);
  v.setUint16(0, 1);
  v.setUint32(14, 34);
  v.setUint32(30, 60);
  v.setUint32(34, 2);
  v.setUint16(38, 2);
  v.setUint32(40, 16);
  v.setUint16(44, 3);
  v.setUint32(46, 16);
  v.setUint8(50, 3);
  v.setInt16(53, 8192);
  v.setUint16(60, 1);
  v.setUint32(62, 12);
  v.setUint16(66, 1);
  v.setUint32(68, 28);
  v.setUint16(72, 2);
  v.setUint16(74, 1);
  v.setInt16(78, 16384);
  v.setInt16(80, 16384);
  v.setUint16(88, 1);
  v.setUint16(90, 1);
  v.setUint16(92, 1);
  v.setInt16(96, 500);
  const variable = withTable(fixture('variable.ttf'), 'COLR', color);
  const instance = openInstance(variable, { wght: 900, wdth: 100 }, 'WeaselFixture-Black');
  const colr = tableOf(staticFont(variable, instance), 'COLR')!;
  expect(colr.getUint32(30)).toBe(0);
  expect(colr.getUint8(50)).toBe(2);
  expect(colr.getInt16(53)).toBe(8692);
});

it('identifies the exported Bold instance as a distinct bold face', async () => {
  const variable = tableOf(fixture('variable.ttf'), 'name')!;
  const cut = (await named('Bold')).embedding!().sfnt;
  const name = tableOf(cut, 'name')!;
  const records = nameRecords(name);
  const names = (id: number) => new Set(records.filter((record) => record.id === id).map((record) => decodeName(name, record)));
  expect(names(2)).toEqual(new Set(['Bold']));
  expect(names(4)).toEqual(new Set(['Weasel Fixture Bold']));
  expect(names(3)).not.toEqual(new Set(nameRecords(variable).filter((record) => record.id === 3)
    .map((record) => decodeName(variable, record))));
  expect(field(cut, 'head', 44) & 3).toBe(1);
  expect(field(cut, 'OS/2', 62) & 0x61).toBe(0x20);
});
