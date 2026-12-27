import { expect, it } from 'vitest';
import { cloneEqual } from './cloneEqual';

const files = (...bytes: string[]): FileList => {
  const transfer = new DataTransfer();
  for (const b of bytes) transfer.items.add(new File([b], 'a.txt', { lastModified: 5 }));
  return transfer.files;
};
const quad = (x: number): DOMQuad => new DOMQuad({ x }, { x: 1 }, { x: 2 }, { x: 3 });

it.each<[string, object, object]>([
  ['DOMException', new DOMException('stopped', 'AbortError'), new DOMException('stopped', 'DataError')],
  ['ImageData', new ImageData(new Uint8ClampedArray([1, 2, 3, 4]), 1), new ImageData(new Uint8ClampedArray([1, 2, 3, 5]), 1)],
  ['DOMPoint', new DOMPoint(1, 2, 3, 4), new DOMPoint(1, 2, 3, 5)],
  ['DOMPointReadOnly', new DOMPointReadOnly(1, 2), new DOMPointReadOnly(2, 1)],
  ['DOMRect', new DOMRect(1, 2, 3, 4), new DOMRect(1, 2, 3, 5)],
  ['DOMRectReadOnly', new DOMRectReadOnly(1, 2, 3, 4), new DOMRectReadOnly(0, 2, 3, 4)],
  ['DOMQuad', quad(0), quad(9)],
  ['DOMMatrix', new DOMMatrix([1, 0, 0, 1, 5, 6]), new DOMMatrix([1, 0, 0, 1, 5, 7])],
  ['DOMMatrixReadOnly', new DOMMatrixReadOnly([1, 0, 0, 1, 5, 6]), new DOMMatrixReadOnly([1, 0, 0, 1, 4, 6])],
  ['FileList', files('ab', 'c'), files('ab', 'd')],
])('matches a structured clone of a %s, and not one of another', async (_, held, other) => {
  expect(await cloneEqual({ held }, structuredClone({ held }))).toBe(true);
  expect(await cloneEqual(held, structuredClone(other))).toBe(false);
});

it('compares an ImageData by its pixels, wherever they sit in their buffer', async () => {
  const pixels = (last: number): Uint8ClampedArray<ArrayBuffer> => new Uint8ClampedArray([1, 2, 3, last]);
  const inside = new Uint8ClampedArray(new Uint8ClampedArray([9, 9, 9, 9, 1, 2, 3, 4]).buffer, 4, 4);
  expect(await cloneEqual(new ImageData(inside, 1), new ImageData(pixels(4), 1))).toBe(true);
  expect(await cloneEqual(new ImageData(inside, 1), new ImageData(pixels(5), 1))).toBe(false);
  expect(await cloneEqual(new ImageData(inside, 1), new ImageData(inside, 1, 1, { colorSpace: 'display-p3' }))).toBe(false);
});

it('matches the clone of a value holding a DOMQuad or FileList beside one of its own parts', async () => {
  const corners = quad(0);
  const list = files('ab', 'c');
  for (const held of [{ corners, first: corners.p1 }, { first: corners.p1, corners }, { list, first: list[0] }, { first: list[0], list }]) {
    expect(await cloneEqual(held, structuredClone(held))).toBe(true);
  }
  expect(await cloneEqual({ corners, first: corners.p1 }, { corners: structuredClone(corners), first: new DOMPoint(5) })).toBe(false);
});
