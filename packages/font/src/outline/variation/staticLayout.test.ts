import { expect, it } from 'vitest';
import { u16 } from '../kerning/gposTable.fixture';
import { settleGdef, settleGpos } from './staticLayout';

const words = (...values: number[]): number[] => values.flatMap(u16);

function single(): number[] {
  return words(1, 10, 0x44, 8, 16, 1, 1, 1, 0, 0, 0x8000);
}

function gpos(...subtables: { type: number; bytes: number[] }[]): Uint8Array<ArrayBuffer> {
  const count = subtables.length;
  let sub = 2 + count * 10;
  return Uint8Array.from([
    ...words(1, 0, 0, 0, 10, count),
    ...subtables.flatMap((_, i) => u16(2 + count * 2 + i * 8)),
    ...subtables.flatMap(({ type, bytes }, i) => {
      const offset = sub - (2 + count * 2 + i * 8);
      sub += bytes.length;
      return words(type, 0, 1, offset);
    }),
    ...subtables.flatMap(({ bytes }) => bytes),
  ]);
}

it('keeps all GPOS values at their defaults on budget exhaustion', () => {
  const oversized = words(2, 0, 0x44, 0, 0, 0, 300, 300);
  const data = gpos({ type: 1, bytes: single() }, { type: 2, bytes: oversized }, { type: 1, bytes: single() });
  const original = data.slice();
  expect(settleGpos(data, () => 20)).toEqual(original);
});

function pairLookup(bytes: number[]): Uint8Array<ArrayBuffer> {
  return Uint8Array.from([...words(1, 0, 0, 0, 10, 1, 4, 2, 0, 2, 10, 22), ...bytes]);
}

function position(view: DataView, index: number): number {
  const list = view.getUint16(8);
  const lookup = list + view.getUint16(list + 2);
  const sub = lookup + view.getUint16(lookup + 6 + index * 2);
  return view.getUint16(lookup) === 9 ? sub + view.getUint32(sub + 4) : sub;
}

function pairValues(view: DataView, index: number): { delta: number; device: number[] }[] {
  const sub = position(view, index);
  const format = view.getUint16(sub + 4);
  const set = sub + view.getUint16(sub + 10);
  let at = set + 2;
  return Array.from({ length: view.getUint16(set) }, () => {
    at += 2;
    const delta = format & 4 ? view.getInt16(at) : 0;
    if (format & 4) at += 2;
    const offset = format & 0x40 ? view.getUint16(at) : 0;
    if (format & 0x40) at += 2;
    const device = offset ? Array.from({ length: 4 }, (_, i) => view.getUint16(set + offset + i * 2)) : [];
    return { delta, device };
  });
}

it('keeps both the design-unit variation and the ppem Device adjustment in a pair column', () => {
  const data = pairLookup(words(
    1, 24, 0x40, 0, 1, 30,
    1, 42, 0x40, 0, 1, 18,
    1, 1, 1,
    2, 2, 10, 3, 16,
    0, 0, 0x8000,
    12, 12, 1, 0x4000,
    1, 1, 4,
  ));
  const out = settleGpos(data, () => 20);
  expect(pairValues(new DataView(out.buffer), 0)).toEqual([
    { delta: 20, device: [] }, { delta: 0, device: [12, 12, 1, 0x4000] },
  ]);
});

it.each([0x40, 4])('settles a shared PairSet with second subtable ValueFormat %s', (secondFormat) => {
  const data = pairLookup(words(
    1, 24, 0x40, 0, 1, 36,
    1, 18, secondFormat, 0, 1, 24,
    1, 1, 1,
    1, 1, 4,
    1, 2, 6,
    0, 0, 0x8000,
  ));
  const out = settleGpos(data, () => 20);
  const view = new DataView(out.buffer);
  expect(pairValues(view, 0)).toEqual([{ delta: 20, device: [] }]);
  expect(pairValues(view, 1)).toEqual([{ delta: secondFormat === 4 ? 6 : 20, device: [] }]);
});

it('leaves a positioning subtable intact when a referenced device is out of bounds', () => {
  const attachment = words(1, 0, 1, 10, 0, 3, 8, 9, 10, 0xffff, 0, 0, 0x8000);
  const data = gpos({ type: 3, bytes: attachment });
  expect(settleGpos(data, () => 20)).toEqual(data);
});

it('keeps GDEF carets at their defaults on budget exhaustion and clears the store', () => {
  const data = Uint8Array.from(words(
    1, 3, 0, 0, 18, 0, 0, 0, 42,
    0, 3, 10, 26, 28,
    1, 4, 3, 8, 6, 0, 0, 0x8000,
    0xffff, 0xffff,
  ));
  const expected = data.slice();
  const header = new DataView(expected.buffer);
  header.setUint16(2, 2);
  header.setUint32(14, 0);
  settleGdef(data, () => 20);
  expect(data).toEqual(expected);
});
