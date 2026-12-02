import { describe, expect, it } from 'vitest';
import { cloneEqual } from './cloneEqual';

describe('cloneEqual', () => {
  it('reads a hole in the held array as undefined, not as matching anything', async () => {
    // eslint-disable-next-line no-sparse-arrays
    expect(await cloneEqual([, 1], [2, 1])).toBe(false);
    // eslint-disable-next-line no-sparse-arrays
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
      // eslint-disable-next-line no-new-wrappers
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
    // eslint-disable-next-line no-new-wrappers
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
});
