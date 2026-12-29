import { describe, expect, it } from 'vitest';
import { checkCmap } from './cmapCheck';

const u16 = (n: number) => [(n >> 8) & 0xff, n & 0xff];
const u32 = (n: number) => [...u16(n >>> 16), ...u16(n & 0xffff)];

/** A `cmap` whose one encoding record names `subtable`, with `neighbor` behind it. */
const cmap = (subtable: number[], neighbor: number[] = []): DataView =>
  new DataView(new Uint8Array([...u16(0), ...u16(1), ...u16(3), ...u16(1), ...u32(12), ...subtable, ...neighbor]).buffer);

/** A format 4 subtable mapping U+0041 to U+0043 through a glyph id array of `ids`, then its closing segment. */
function format4(ids: number[]): number[] {
  const length = 16 + 2 * 8 + ids.length * 2;
  return [
    ...u16(4), ...u16(length), ...u16(0), ...u16(4), ...u16(0), ...u16(0), ...u16(0),
    ...u16(0x43), ...u16(0xffff), ...u16(0), ...u16(0x41), ...u16(0xffff), ...u16(0), ...u16(1), ...u16(4), ...u16(0),
    ...ids.flatMap(u16),
  ];
}

/** A subtable of `format`, 12 or 13, mapping U+0041 to U+0043. */
const grouped = (format: number): number[] =>
  [...u16(format), ...u16(0), ...u32(28), ...u32(0), ...u32(1), ...u32(0x41), ...u32(0x43), ...u32(1)];

const format0 = (glyphs: number): number[] => [...u16(0), ...u16(6 + glyphs), ...u16(0), ...Array<number>(glyphs).fill(1)];

/** `bytes` with the big-endian word at `at` replaced. */
const poke = (bytes: number[], at: number, value: number): number[] => [...bytes.slice(0, at), ...u16(value), ...bytes.slice(at + 2)];

describe('checkCmap', () => {
  it('refuses a header that ends before its encoding count', () => {
    const bytes = new Uint8Array(8);
    expect(() => checkCmap(new DataView(bytes.buffer, 0, 2))).toThrow(/header is cut off/);
  });

  // Zeros, so a count reaching into it names no extra code points and only the bounds can refuse it.
  const neighbor = Array<number>(400).fill(0);

  it.each([
    ['format 0', format0(256)],
    ['format 4', format4([1, 2, 3])],
    ['format 12', grouped(12)],
    ['format 13', grouped(13)],
  ])('passes a whole %s subtable', (_what, subtable) => {
    expect(() => checkCmap(cmap(subtable))).not.toThrow();
    expect(() => checkCmap(cmap(subtable, neighbor))).not.toThrow();
  });

  it.each([
    ['a glyph id array missing its last word', format4([1, 2])],
    ['a segment count that runs past it', poke(format4([1, 2, 3]), 6, 40)],
    ['a format 12 group count that runs past it', poke(grouped(12), 14, 20)],
    ['a format 13 group count that runs past it', poke(grouped(13), 14, 20)],
    ['format 0 glyph ids missing', format0(200)],
    ['a length shorter than its header', poke(grouped(12), 6, 12)],
  ])('refuses a subtable with %s, whatever bytes follow it', (_what, subtable) => {
    expect(() => checkCmap(cmap(subtable))).toThrow(/run past the subtable/);
    expect(() => checkCmap(cmap(subtable, neighbor))).toThrow(/run past the subtable/);
  });
});
