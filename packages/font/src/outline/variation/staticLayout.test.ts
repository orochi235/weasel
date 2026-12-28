import { expect, it } from 'vitest';
import { u16 } from '../gposTable.fixture';
import { settleGpos } from './staticLayout';

const words = (...values: number[]): number[] => values.flatMap(u16);

function single(): number[] {
  return words(1, 10, 0x44, 8, 16, 1, 1, 1, 0, 0, 0x8000);
}

function gpos(...subtables: number[][]): Uint8Array<ArrayBuffer> {
  const count = subtables.length;
  let sub = 2 + count * 10;
  return Uint8Array.from([
    ...words(1, 0, 0, 0, 10, count),
    ...subtables.flatMap((_, i) => u16(2 + count * 2 + i * 8)),
    ...subtables.flatMap((bytes, i) => {
      const offset = sub - (2 + count * 2 + i * 8);
      sub += bytes.length;
      return words(bytes.length === 16 ? 2 : 1, 0, 1, offset);
    }),
    ...subtables.flat(),
  ]);
}

it('keeps all GPOS values at their defaults on budget exhaustion', () => {
  const oversized = words(2, 0, 0x44, 0, 0, 0, 300, 300);
  const data = gpos(single(), oversized, single());
  const original = data.slice();
  settleGpos(data, () => 20);
  expect(data).toEqual(original);
});
