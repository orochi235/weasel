/**
 * CFF2 outlines read by the face's own charstring reader, at the coordinates its advances and kerning use. The fixture
 * is `variable-cff2.otf` (`packages/font/scripts/gen-variable-fixture.py`), with tables edited or replaced below.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import * as opentype from 'opentype.js';
import { describe, expect, it } from 'vitest';
import { tablesOf, withTable } from '../../pbt.fixture';
import { checkCff } from './cffCheck';
import { createOpenTypeParser, openTypeModuleOf } from '../parsing/opentypeParser';
import { normalizedCoordinates } from '../variation/coordinates';
import { cff2Outlines } from '../variation/cff2Outline';

const fixture = (): ArrayBuffer => {
  const buf = readFileSync(resolve(import.meta.dirname, '../__fixtures__', 'variable-cff2.otf'));
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
};
const A = 0x41;
const numbersOf = (d: string): number[] => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
const open = (bytes: ArrayBuffer, style?: string) =>
  createOpenTypeParser(style && `WeaselFixtureCFF-${style}`)(bytes);

/** `bytes` with table `tag`'s bytes edited in place by `edit`. */
function edited(bytes: ArrayBuffer, tag: string, edit: (table: DataView) => void): ArrayBuffer {
  const at = tablesOf(bytes).find((t) => t.tag === tag)!;
  edit(new DataView(bytes, at.offset, at.length));
  return bytes;
}

/** Sets the user coordinates of the fixture's fvar instance `index` (Regular, Bold, ThinNarrow, …). */
const withInstanceAt = (bytes: ArrayBuffer, index: number, wght: number, wdth: number): ArrayBuffer =>
  edited(bytes, 'fvar', (f) => {
    const at = f.getUint16(4) + f.getUint16(8) * f.getUint16(10) + index * f.getUint16(14);
    f.setInt32(at + 4, wght * 65536);
    f.setInt32(at + 8, wdth * 65536);
  });

const u16 = (n: number): number[] => [(n >> 8) & 255, n & 255];
const u32 = (n: number): number[] => [...u16(n >>> 16), ...u16(n)];
/** A charstring or DICT integer in its five-byte form. */
const int32 = (n: number): number[] => [29, ...u32(n)];
/** A charstring operand as a shortint. */
const short = (n: number): number[] => [28, ...u16(n)];
const F2DOT14 = (v: number): number[] => u16(Math.round(v * 16384) & 0xffff);

/** A CFF2 INDEX of `items`, counted in four bytes, with four-byte offsets. */
function index(items: readonly number[][]): number[] {
  if (items.length === 0) return u32(0);
  const offsets = [1];
  for (const item of items) offsets.push(offsets[offsets.length - 1]! + item.length);
  return [...u32(items.length), 4, ...offsets.flatMap(u32), ...items.flat()];
}

/** An ItemVariationStore over the fixture's two axes (wght, wdth): each region a `[start, peak, end]` per axis, and
 *  each ItemVariationData the regions it names. */
function itemStore(regions: readonly (readonly [number, number, number])[][], data: readonly number[][]): number[] {
  const header = 8 + data.length * 4;
  const list = [...u16(2), ...u16(regions.length), ...regions.flatMap((axes) => axes.flatMap((r) => r.flatMap(F2DOT14)))];
  const blocks = data.map((names) => [...u16(0), ...u16(0), ...u16(names.length), ...names.flatMap(u16)]);
  const offsets: number[] = [];
  let at = header + list.length;
  for (const block of blocks) { offsets.push(at); at += block.length; }
  return [...u16(1), ...u32(header), ...u16(data.length), ...offsets.flatMap(u32), ...list, ...blocks.flat()];
}

/** A CFF2 table holding `charStrings`, one Font DICT whose Private DICT holds `privateDict`, and `store` as its
 *  variation store when given. */
function cff2(charStrings: number[][], store?: number[], privateDict: number[] = []): Uint8Array {
  const topSize = 6 + 7 + (store ? 6 : 0);
  const gsubrs = index([]);
  const charIndex = index(charStrings);
  const charsAt = 5 + topSize + gsubrs.length;
  const fdArrayAt = charsAt + charIndex.length;
  const fdArraySize = index([[...int32(0), ...int32(0), 18]]).length;
  const privateAt = fdArrayAt + fdArraySize;
  const storeAt = privateAt + privateDict.length;
  const fdArray = index([[...int32(privateDict.length), ...int32(privateAt), 18]]);
  const top = [...int32(charsAt), 17, ...int32(fdArrayAt), 12, 36, ...(store ? [...int32(storeAt), 24] : [])];
  const vstore = store ? [...u16(store.length), ...store] : [];
  return new Uint8Array([2, 0, 5, ...u16(top.length), ...top, ...gsubrs, ...charIndex, ...fdArray, ...privateDict, ...vstore]);
}

/** The fixture's glyph count, so a replaced CFF2 table covers every glyph `maxp` counts, and the glyph of "A". */
const GLYPHS = new DataView(fixture()).getUint16(tablesOf(fixture()).find((t) => t.tag === 'maxp')!.offset + 4);
const GID_A = (await createOpenTypeParser()(fixture())).embedding!().glyphIndexOf(A)!;
const glyphs = (a: number[]): number[][] => Array.from({ length: GLYPHS }, (_, gid) => (gid === GID_A ? a : []));

describe('a CFF2 face', () => {
  it('draws a glyph with no blend where the font has no variation store', async () => {
    // rmoveto, then two lines: a corner 100 units each way.
    const a = [...short(0), ...short(0), 21, ...short(100), ...short(0), ...short(0), ...short(100), 5];
    const bytes = withTable(fixture(), 'CFF2', cff2(glyphs(a)));
    for (const style of [undefined, 'ThinNarrow']) {
      expect((await open(bytes.slice(0), style)).glyphD(A)).toBe('M0 0L0.10000 0L0.10000-0.10000Z');
    }
  });

  it('blends each operand by the regions of the variation data the latest vsindex names', async () => {
    // Data 0 varies over a region at the top of the weight axis, data 1 over one at its bottom.
    const store = itemStore([
      [[0, 1, 1], [0, 0, 0]],
      [[-1, -1, 0], [0, 0, 0]],
    ], [[0], [1]]);
    const a = [
      ...short(0), ...short(0), 21,
      ...short(100), ...short(10), ...short(1), 16, ...short(0), 5, // a line 100 + 10 × region 0 across
      ...short(1), 15,
      ...short(0), ...short(100), ...short(20), ...short(1), 16, 5, // a line 100 + 20 × region 1 up
    ];
    const bytes = withTable(fixture(), 'CFF2', cff2(glyphs(a), store));
    // ThinNarrow stands at the weight axis's minimum.
    expect((await open(bytes.slice(0), 'ThinNarrow')).glyphD(A)).toBe('M0 0L0.10000 0L0.10000-0.12000Z');
    expect((await open(bytes.slice(0), 'Bold')).glyphD(A)).toMatch(/^M0 0L0\.10[1-9]\d* 0L0\.10[1-9]\d*-0\.10000Z$/);
    expect((await open(bytes.slice(0))).glyphD(A)).toBe('M0 0L0.10000 0L0.10000-0.10000Z');
  });

  it('rejects region data that extends beyond the declared variation store', () => {
    const store = itemStore([[[0, 1, 1], [0, 0, 0]]], [[0]]);
    const bytes = cff2([[]], store);
    const table = new DataView(bytes.buffer);
    table.setUint16(bytes.length - store.length - 2, 16);
    expect(() => cff2Outlines(table, [0, 0])).toThrow(/variation store cannot be read/);
  });

  it('starts from the variation data its Private DICT names', async () => {
    const store = itemStore([[[0, 1, 1], [0, 0, 0]], [[-1, -1, 0], [0, 0, 0]]], [[0], [1]]);
    const a = [...short(0), ...short(0), 21, ...short(0), ...short(100), ...short(20), ...short(1), 16, 5];
    const bytes = withTable(fixture(), 'CFF2', cff2(glyphs(a), store, [...int32(1), 22]));
    expect((await open(bytes, 'ThinNarrow')).glyphD(A)).toBe('M0 0L0-0.12000Z');
  });

  it('refuses a glyph alone whose charstring cannot be read', async () => {
    const bytes = withTable(fixture(), 'CFF2', cff2(glyphs([...short(5), 5])));
    const face = await open(bytes);
    expect(() => face.glyphD(A)).toThrow(/CFF2 charstring is damaged/);
    expect(face.advanceOf(A)).not.toBeNull();
  });

  it('draws at the scale of the font\'s own units per em', async () => {
    const [standard, wide] = [fixture(), edited(fixture(), 'head', (h) => h.setUint16(18, 2048))];
    for (const style of [undefined, 'BlackCondensed']) {
      const at1000 = numbersOf((await open(standard.slice(0), style)).glyphD(A)!).map((n) => n * 1000);
      const at2048 = numbersOf((await open(wide.slice(0), style)).glyphD(A)!).map((n) => n * 2048);
      at2048.forEach((n, i) => expect(Math.abs(n - at1000[i]!)).toBeLessThan(0.05));
    }
  });

  it('draws an axis standing at a default its range ends on as the default, not the far end', async () => {
    // ThinNarrow moved to the weight default, with the axis's maximum moved down to it in one copy.
    const plain = withInstanceAt(fixture(), 2, 400, 75);
    const collapsed = edited(withInstanceAt(fixture(), 2, 400, 75), 'fvar', (f) => f.setInt32(f.getUint16(4) + 12, 400 * 65536));
    const [a, b] = [await open(plain, 'ThinNarrow'), await open(collapsed, 'ThinNarrow')];
    expect(b.glyphD(A)).toBe(a.glyphD(A));
    expect(b.advanceOf(A)).toBe(a.advanceOf(A));
  });

  it('draws at the coordinates avar 2\'s cross-axis deltas move it to, as it spaces there', async () => {
    // Both copies drop the fixture's segment maps; one moves weight half way up wherever width is at its minimum.
    const avar1 = [...u32(0x00010000), ...u16(0), ...u16(2), ...u16(0), ...u16(0)];
    const varStore = [
      ...u16(1), ...u32(12), ...u16(1), ...u32(28),
      ...u16(2), ...u16(1), ...F2DOT14(0), ...F2DOT14(0), ...F2DOT14(0), ...F2DOT14(-1), ...F2DOT14(-1), ...F2DOT14(0),
      ...u16(2), ...u16(1), ...u16(1), ...u16(0), ...u16(8192), ...u16(0),
    ];
    const avar2 = [...u32(0x00020000), ...u16(0), ...u16(2), ...u16(0), ...u16(0), ...u32(0), ...u32(20), ...varStore];
    const moved = withTable(withInstanceAt(fixture(), 2, 400, 75), 'avar', new Uint8Array(avar2));
    const there = withTable(withInstanceAt(fixture(), 2, 650, 75), 'avar', new Uint8Array(avar1));
    const [a, b] = [await open(moved, 'ThinNarrow'), await open(there, 'ThinNarrow')];
    expect(a.advanceOf(A)).toBe(b.advanceOf(A));
    expect(a.glyphD(A)).toBe(b.glyphD(A));
    expect(a.glyphD(A)).not.toBe((await open(withTable(withInstanceAt(fixture(), 2, 400, 75), 'avar', new Uint8Array(avar1)), 'ThinNarrow')).glyphD(A));
  });

  it('evaluates avar 2 regions at the rounded coordinates', () => {
    const store = [
      ...u16(1), ...u32(12), ...u16(1), ...u32(28),
      ...u16(2), ...u16(1), ...u16(8191), ...u16(8192), ...u16(8193), ...u16(0), ...u16(0), ...u16(0),
      ...u16(2), ...u16(1), ...u16(1), ...u16(0), ...u16(0), ...u16(10),
    ];
    const avar = [...u32(0x00020000), ...u16(0), ...u16(2), ...u16(0), ...u16(0), ...u32(0), ...u32(20), ...store];
    const bytes = withTable(fixture(), 'avar', new Uint8Array(avar));
    expect(normalizedCoordinates(bytes, { wght: 650 + 500 / 65536 })).toEqual([0.5, 10 / 16384]);
  });

  it('draws the stored default from a parsed font whatever instance opentype.js has selected on it', async () => {
    const bytes = fixture();
    const fresh = await open(bytes.slice(0));
    const parsed = openTypeModuleOf(opentype).parse(bytes.slice(0));
    (parsed as unknown as { variation: { set(coords: Record<string, number>): void } }).variation.set({ wght: 850, wdth: 80 });
    const face = await createOpenTypeParser(undefined, parsed)(bytes.slice(0));
    expect(face.glyphD(A)).toBe(fresh.glyphD(A));
    expect(face.advanceOf(A)).toBe(fresh.advanceOf(A));
  });
});

describe('CFF2 Font DICTs sharing local subroutines', () => {
  const FONTS = 6;
  /** A one-glyph CFF2 table of six Font DICTs, each naming one of `privates` Private DICTs, all with one Local Subr
   *  INDEX of 200 empty subroutines. */
  function sharing(privates: number): DataView {
    const PRIVATE_BYTES = 6;
    const charStrings = index([[]]);
    const topSize = 13;
    const charsAt = 5 + topSize + 4;
    const fdArrayAt = charsAt + charStrings.length;
    const fdArrayOf = (at: number) => index(Array.from({ length: FONTS }, (_, i) =>
      [...int32(PRIVATE_BYTES), ...int32(at + (i % privates) * PRIVATE_BYTES), 18]));
    const privatesAt = fdArrayAt + fdArrayOf(0).length;
    const subrsAt = privatesAt + privates * PRIVATE_BYTES;
    return new DataView(new Uint8Array([
      2, 0, 5, ...u16(topSize), ...int32(charsAt), 17, ...int32(fdArrayAt), 12, 36, ...u32(0), ...charStrings,
      ...fdArrayOf(privatesAt),
      ...Array.from({ length: privates }, (_, i) => [...int32(subrsAt - privatesAt - i * PRIVATE_BYTES), 19]).flat(),
      ...u32(200), 1, ...Array<number>(201).fill(1),
    ]).buffer);
  }

  it.each([['one Private DICT', 1], ['Private DICTs of their own', FONTS]])('open through %s, reading the subroutines once', (_what, privates) => {
    const table = sharing(privates);
    expect(() => checkCff(table)).not.toThrow();
    expect(() => cff2Outlines(table, undefined)).not.toThrow();
  });
});
