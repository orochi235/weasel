import { expect, it } from 'vitest';
import { writeSfnt } from '../writeSfnt';
import { cvarDeltas, gvarReader } from './tupleVariations';

const words = (...values: number[]): number[] => values.flatMap((value) => [value >>> 8 & 255, value & 255]);

function tuples(payloads: number[][], sizes = payloads.map((payload) => payload.length)): number[] {
  return [
    ...words(payloads.length, 4 + 6 * payloads.length),
    ...sizes.flatMap((size) => words(size, 0x8000, 0x4000)),
    ...payloads.flat(),
  ];
}

function gvar(records: number[][], firstLength = records[0]!.length): Uint8Array {
  const offsets = [0, firstLength];
  for (const record of records.slice(1)) offsets.push(offsets.at(-1)! + record.length);
  const long = offsets.flatMap((offset) => words(0, offset));
  return Uint8Array.from([...words(1, 0, 1, 0, 0, 0, records.length, 1, 0, 20 + long.length), ...long, ...records.flat()]);
}

function cvar(record: number[], major = 1, minor = 0): ArrayBuffer {
  const bytes = Uint8Array.from([...words(major, minor), ...record]);
  new DataView(bytes.buffer).setUint16(6, new DataView(bytes.buffer).getUint16(6) + 4);
  return writeSfnt(new Map([['cvar', bytes]]));
}

it.each([false, true])('bounds tuple data when followed by another tuple (%s)', (followed) => {
  const sizes = followed ? [1, 2] : [1];
  const record = tuples(followed ? [[0], [10, 0]] : [[0, 10]], sizes);
  expect(cvarDeltas(cvar(record), [1], 1)).toBeNull();

  const glyphRecord = tuples(followed ? [[0x83], [0x83, 0x83]] : [[0x83, 0x83]], sizes);
  const font = writeSfnt(new Map([['gvar', gvar([glyphRecord])]]));
  expect(gvarReader(font, [1])!(0, 0, null)).toBeNull();
});

it('bounds gvar data when followed by another glyph record', () => {
  const record = tuples([[0x83, 0x83]]);
  const font = writeSfnt(new Map([['gvar', gvar([record.slice(0, -1), record])]]));
  const read = gvarReader(font, [1])!;
  expect(read(0, 0, null)).toBeNull();
  expect(read(1, 0, null)?.dx).toEqual(new Float64Array(4));
});

it.each([[2, 0], [1, 1]])('keeps original control values for cvar version %s.%s', (major, minor) => {
  expect(cvarDeltas(cvar(tuples([[0, 10]]), major, minor), [1], 1)).toBeNull();
});
