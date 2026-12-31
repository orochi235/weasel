import { expect, it } from 'vitest';
import { writeSfnt } from '../container/writeSfnt';
import { glyfInstance } from './glyfInstance';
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

function glyphFont(base: number[], composite: number[], variation: Uint8Array): ArrayBuffer {
  const head = new Uint8Array(54);
  new DataView(head.buffer).setUint16(50, 1);
  return writeSfnt(new Map([
    ['head', head],
    ['maxp', Uint8Array.from(words(1, 0, 2))],
    ['glyf', Uint8Array.from([...base, ...composite])],
    ['loca', Uint8Array.from(words(0, 0, 0, base.length, 0, base.length + composite.length))],
    ['gvar', variation],
  ]));
}

it('uses the metric component even when the composite varies', () => {
  const base = words(0, 0, 0, 0, 0, 0);
  const composite = words(0xffff, 0, 0, 0, 0, 0x0202, 0, 0);
  const variation = gvar([tuples([[3, 0, 20, 0, 0, 0x83]]), tuples([[4, 2, 0, 9, 0, 0, 0x84]])]);
  const instance = glyfInstance(glyphFont(base, composite, variation), [1])!;
  expect(instance.glyph(1)).toMatchObject({ components: [{ args: [2, 0] }] });
  expect(instance.advanceDelta(1)).toBe(20);
});

it('varies the advance of a header-only zero-contour glyph', () => {
  const base = words(0, 0, 0, 0, 0);
  const variation = gvar([tuples([[3, 0, 20, 0, 0, 0x83]]), []]);
  expect(glyfInstance(glyphFont(base, [], variation), [1])!.advanceDelta(0)).toBe(20);
});
