import { expect, it } from 'vitest';
import { u16, u32 } from '../kerning/gposTable.fixture';
import { tableOf } from '../container/sfnt';
import { writeSfnt } from '../container/writeSfnt';
import { openInstance } from './fontInstance';
import { readGlyphs } from './glyf';
import { staticFont } from './staticFont';

const bytes = (...values: number[]): Uint8Array<ArrayBuffer> => Uint8Array.from(values);
const words = (...values: number[]): Uint8Array<ArrayBuffer> => bytes(...values.flatMap(u16));

function sourceFont(extra: [string, Uint8Array][] = []): ArrayBuffer {
  const drawn = words(1, 7, 8, 7, 8, 0, 0, 0x3707, 0x0800);
  const space = words(0, 0, 0, 0, 0, 1, 0x2200);
  const composite = words(0xffff, 0, 0, 0, 0, 2, 1, 0);
  const head = new Uint8Array(54);
  new DataView(head.buffer).setUint16(50, 1);
  const header = new Uint8Array(36);
  new DataView(header.buffer).setUint16(34, 3);
  const metrics = words(100, 7, 150, 0, 140, 0);
  return writeSfnt(new Map([
    ['head', head], ['maxp', words(1, 0, 3)], ['hhea', header], ['vhea', header],
    ['hmtx', metrics], ['vmtx', metrics], ['glyf', bytes(...drawn, ...space, ...composite)],
    ['loca', bytes(...[0, drawn.length, drawn.length + space.length, drawn.length + space.length + composite.length].flatMap(u32))],
    ...extra,
  ]));
}

it('excludes contourless glyphs from bounds and bearing extrema while retaining instructions', () => {
  const sfnt = sourceFont();
  const cut = staticFont(sfnt, openInstance(sfnt, {}, 'Test'));
  expect(tableOf(cut, 'head')!.getInt16(36)).toBe(7);
  for (const tag of ['hhea', 'vhea']) {
    expect(tableOf(cut, tag)!.getInt16(12)).toBe(7);
    expect(tableOf(cut, tag)!.getUint16(10)).toBe(150);
  }
  expect(readGlyphs(cut)!.read(1)).toMatchObject({ kind: 'simple', instructions: bytes(0x22) });
});

it('settles MVAR gasp thresholds within the range count and preserves the sentinel', () => {
  const records = ['gsp0', 'gsp1', 'gsp2'].flatMap((tag) => [
    ...Array.from(tag, (c) => c.charCodeAt(0)), ...u16(0), ...u16(0),
  ]);
  const mvar = bytes(
    ...u16(1), ...u16(0), ...u16(0), ...u16(8), ...u16(3), ...u16(36), ...records,
    ...u16(1), ...u32(12), ...u16(1), ...u32(16),
    ...u16(0), ...u16(1),
    ...u16(1), ...u16(1), ...u16(1), ...u16(0), ...u16(4),
  );
  const sfnt = sourceFont([['MVAR', mvar], ['gasp', words(1, 2, 12, 1, 0xffff, 3, 18, 0)]]);
  const cut = staticFont(sfnt, openInstance(sfnt, {}, 'Test'));
  const gasp = tableOf(cut, 'gasp')!;
  expect([4, 8, 12].map((at) => gasp.getUint16(at))).toEqual([16, 0xffff, 18]);
});
