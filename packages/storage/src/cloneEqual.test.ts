import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cloneEqual, cloneEqualNow } from './cloneEqual';
import { cloneValue, runs, timeoutFor } from './pbt.fixture';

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

  it('equals a copy of a DOMException by its name and message', async () => {
    const held = new DOMException('stopped', 'AbortError');
    expect(await cloneEqual({ held }, { held: new DOMException('stopped', 'AbortError') })).toBe(true);
    expect(await cloneEqual(held, new DOMException('stopped', 'DataError'))).toBe(false);
    expect(await cloneEqual(held, new DOMException('failed', 'AbortError'))).toBe(false);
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

  it('counts the order of an object\'s keys, and of an array\'s named ones, as a clone keeps it', async () => {
    expect(await cloneEqual({ red: 1, blue: 2 }, { blue: 2, red: 1 })).toBe(false);
    expect(await cloneEqual(Object.assign([0], { a: 1, b: 2 }), Object.assign([0], { b: 2, a: 1 }))).toBe(false);
  });

  it('compares only the enumerable keys a clone keeps, whichever side holds another', async () => {
    const hidden = Object.defineProperty({ y: 2 }, 'x', { value: 1, enumerable: false });
    expect(await cloneEqual({ x: 1 }, hidden)).toBe(false);
    expect(await cloneEqual(hidden, { x: 1 })).toBe(false);
    expect(await cloneEqual(hidden, { y: 2 })).toBe(true);
  });

  it('tells apart views at different places in one buffer, as a clone keeps the buffer and offset', async () => {
    const buffer = new Uint8Array([5, 5, 5, 5]).buffer;
    const view = new Uint8Array(buffer, 0, 1);
    expect(await cloneEqual(view, structuredClone(view))).toBe(true);
    expect(await cloneEqual(view, new Uint8Array(buffer, 2, 1))).toBe(false);
    expect(await cloneEqual(view, new Uint8Array([5]))).toBe(false);
  });
});

it('tells a resizable buffer from a fixed one, and from one that can grow further, bare or under a view', async () => {
  const Resizable = ArrayBuffer as unknown as new (length: number, options: { maxByteLength: number }) => ArrayBuffer;
  const buffers = [new ArrayBuffer(4), new Resizable(4, { maxByteLength: 4 }), new Resizable(4, { maxByteLength: 8 })];
  for (const a of buffers) {
    for (const b of buffers) {
      expect(await cloneEqual(a, structuredClone(b))).toBe(a === b);
      expect(await cloneEqual(new Uint8Array(a, 0, 2), structuredClone(new Uint8Array(b, 0, 2)))).toBe(a === b);
    }
  }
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

describe('cloneEqual takes each value as a clone writes it', () => {
  class Doc {
    n = 1;
    get [Symbol.toStringTag]() {
      return 'Doc';
    }
  }
  class ParseError extends Error {
    get [Symbol.toStringTag]() {
      return 'ParseError';
    }
  }
  class Stamp extends Date {
    get [Symbol.toStringTag]() {
      return 'Stamp';
    }
  }
  const named = (name: string, message = 'x'): Error => Object.assign(new Error(message), { name });

  it('equals the clone of an instance of a class with a string tag of its own, at the top and nested', async () => {
    for (const held of [new Doc(), new ParseError('bad'), new Stamp(5)]) {
      expect(await cloneEqual(held, structuredClone(held))).toBe(true);
      expect(await cloneEqual({ list: [held] }, structuredClone({ list: [held] }))).toBe(true);
      expect(cloneEqualNow(held, structuredClone(held))).toBe(true);
    }
    expect(await cloneEqual(new Doc(), { n: 2 })).toBe(false);
    expect(await cloneEqual(new Stamp(5), new Date(6))).toBe(false);
    expect(await cloneEqual(new Doc(), new Doc())).toBe(true);
  });

  it('equals the clone of an instance of a class tagged as a built-in kind it is not', async () => {
    const as = (tag: string, held: object): object => Object.defineProperty(held, Symbol.toStringTag, { value: tag });
    for (const tag of ['Map', 'Date', 'ArrayBuffer', 'Uint8Array', 'Blob', 'DOMException', 'Error', 'Array']) {
      const held = as(tag, { n: 1 });
      expect([tag, await cloneEqual(held, structuredClone(held))]).toEqual([tag, true]);
      expect([tag, await cloneEqual(held, as(tag, { n: 1 }))]).toEqual([tag, true]);
      expect([tag, await cloneEqual(held, { n: 2 })]).toEqual([tag, false]);
      expect([tag, await cloneEqual({ one: held, two: held }, { one: held, two: { n: 1 } })]).toEqual([tag, false]);
    }
    const map = as('Object', new Map([['n', 1]]));
    expect(await cloneEqual(map, structuredClone(map))).toBe(true);
    expect(await cloneEqual(map, new Map([['n', 2]]))).toBe(false);
    expect(await cloneEqual(map, {})).toBe(false);
  });

  it('still tells a value whose state cannot be read from a plain object', async () => {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return;
    const key = await subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    expect(await cloneEqual(key, {})).toBe(false);
    expect(await cloneEqual({}, key)).toBe(false);
    expect(await cloneEqual(key, key)).toBe(true);
  });

  it('reads an error with a name a clone does not keep as an Error', async () => {
    const held = named('ParseError');
    expect(await cloneEqual(held, structuredClone(held))).toBe(true);
    expect(await cloneEqual(held, new Error('x'))).toBe(true);
    expect(await cloneEqual({ e: named('Custom', 'y') }, { e: new Error('y') })).toBe(true);
    expect(await cloneEqual(held, new TypeError('x'))).toBe(false);
    expect(await cloneEqual(new RangeError('x'), new Error('x'))).toBe(false);
  });

  it('reads an error\'s message only from an own data property, as a clone does', async () => {
    const held = Object.defineProperty(new Error(), 'message', { get: () => 'computed', enumerable: false });
    expect(await cloneEqual(held, structuredClone(held))).toBe(true);
    expect(await cloneEqual(held, new Error('computed'))).toBe(false);
  });

  it('answers false, never throwing, for a detached buffer or a view over one', async () => {
    const detach = (): ArrayBuffer => {
      const buffer = new ArrayBuffer(4);
      structuredClone(buffer, { transfer: [buffer] });
      return buffer;
    };
    const gone = detach();
    for (const held of [gone, new Uint8Array(new ArrayBuffer(4)), new DataView(new ArrayBuffer(4))]) {
      const view = ArrayBuffer.isView(held) ? held : undefined;
      if (view) structuredClone(view.buffer, { transfer: [view.buffer as ArrayBuffer] });
      expect(await cloneEqual(held, new ArrayBuffer(0))).toBe(false);
      expect(await cloneEqual({ held }, { held: new Uint8Array(0) })).toBe(false);
      expect(cloneEqualNow({ held }, { held: new DataView(new ArrayBuffer(0)) })).toBe(false);
      expect(cloneEqualNow(new Uint8Array(0), held)).toBe(false);
      expect(await cloneEqual(held, held)).toBe(true);
      expect(await cloneEqual([held], [held])).toBe(true);
    }
  });

  const extra = fc.oneof(
    fc.tuple(fc.constantFrom('ParseError', 'Error', 'TypeError', 'AbortError'), fc.string({ maxLength: 4 })).map(
      ([name, message]) => named(name, message),
    ),
    fc.integer().map((n) => Object.assign(new Doc(), { n })),
    fc.string({ maxLength: 4 }).map((message) => new ParseError(message)),
  );

  it(
    'equals a structured clone of any value it is given, custom-named errors and tagged classes among them',
    async () => {
      await fc.assert(
        fc.asyncProperty(fc.oneof(cloneValue, extra, fc.array(fc.oneof(cloneValue, extra), { maxLength: 3 })), async (held) => {
          expect(await cloneEqual(held, structuredClone(held))).toBe(true);
        }),
        runs(100),
      );
    },
    timeoutFor(100, 1),
  );
});
