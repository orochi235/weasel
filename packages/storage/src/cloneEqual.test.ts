import { describe, expect, it } from 'vitest';
import { cloneEqual } from './cloneEqual';

describe('cloneEqual', () => {
  it('reads a hole in the held array as undefined, not as matching anything', async () => {
    expect(await cloneEqual([, 1], [2, 1])).toBe(false);
    expect(await cloneEqual([, 1], [undefined, 1])).toBe(true);
  });

  it('compares two cyclic records without overflowing the stack', async () => {
    const a: Record<string, unknown> = { n: 1 };
    a.self = a;
    expect(await cloneEqual(a, structuredClone(a))).toBe(true);
    const b = structuredClone(a);
    (b.self as Record<string, unknown>).n = 2;
    const c: Record<string, unknown> = { n: 1, self: { n: 2 } };
    expect(await cloneEqual(a, c)).toBe(false);
  });

  it('equals a clone of a Blob, File, boxed primitive or Error', async () => {
    const held = {
      boxed: [new Number(1), new String('s'), new Boolean(true), Object(2n)],
      error: new RangeError('nope', { cause: 3 }),
    };
    expect(await cloneEqual(held, structuredClone(held))).toBe(true);
    // jsdom's Blob does not survive Node's structuredClone, so the copies are built by hand.
    expect(await cloneEqual(new Blob(['abc'], { type: 'text/plain' }), new Blob(['abc'], { type: 'text/plain' }))).toBe(
      true,
    );
    const file = (): File => new File(['xyz'], 'a.txt', { lastModified: 5 });
    expect(await cloneEqual({ file: file() }, { file: file() })).toBe(true);
  });

  it('tells apart Blobs with different bytes, and Errors with different messages', async () => {
    expect(await cloneEqual(new Blob(['abc']), new Blob(['abd']))).toBe(false);
    expect(await cloneEqual(new Error('a'), new Error('b'))).toBe(false);
    expect(await cloneEqual(new Number(1), new Number(2))).toBe(false);
  });

  it('equals the plain object a clone of a class instance reads back as', async () => {
    class Point {
      constructor(
        public x: number,
        public y: number,
      ) {}
    }
    expect(await cloneEqual(new Point(1, 2), { x: 1, y: 2 })).toBe(true);
  });

  it('tells two references to one object apart from two equal objects, as a clone keeps them', async () => {
    const shared = { n: 1 };
    const held = { a: shared, b: shared };
    expect(await cloneEqual(held, structuredClone(held))).toBe(true);
    expect(await cloneEqual(held, { a: { n: 1 }, b: { n: 1 } })).toBe(false);
    expect(await cloneEqual({ a: { n: 1 }, b: { n: 1 } }, held)).toBe(false);
    expect(await cloneEqual(held, { a: shared, b: { n: 1 } })).toBe(false);
  });

  it('compares the named properties of an array, which a clone keeps beside its elements', async () => {
    const labeled = (label: string): unknown[] => Object.assign([1, 2], { label });
    expect(await cloneEqual(labeled('a'), structuredClone(labeled('a')))).toBe(true);
    expect(await cloneEqual(labeled('a'), labeled('b'))).toBe(false);
    expect(await cloneEqual(labeled('a'), [1, 2])).toBe(false);
  });

  it('tells apart views at different places in one buffer, as a clone keeps the buffer and offset', async () => {
    const buffer = new Uint8Array([5, 5, 5, 5]).buffer;
    const view = new Uint8Array(buffer, 0, 1);
    expect(await cloneEqual(view, structuredClone(view))).toBe(true);
    expect(await cloneEqual(view, new Uint8Array(buffer, 2, 1))).toBe(false);
    expect(await cloneEqual(view, new Uint8Array([5]))).toBe(false);
  });
});

it('pairs descendants of shared containers before comparing other references to them', async () => {
  const item = { size: 1 };
  const view = new Uint8Array(1);
  for (const [group, child, copy] of [
    [{ item }, item, { ...item }],
    [[item], item, { ...item }],
    [new Map([[item, 1]]), item, { ...item }],
    [new Set([item]), item, { ...item }],
    [new Error('failed', { cause: item }), item, { ...item }],
    [view, view.buffer, view.buffer.slice(0)],
  ]) {
    const held = { group, selected: child };
    const detached = { group, selected: copy };
    expect(await cloneEqual(held, detached)).toBe(false);
    expect(await cloneEqual(detached, held)).toBe(false);
    expect(await cloneEqual(held, { ...held })).toBe(true);
  }
});
