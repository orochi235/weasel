import { describe, it, expect, vi } from 'vitest';
import { serialize, serializedNumber, unescapeKey } from './serialize';

describe('serialize', () => {
  it('passes plain data through', () => {
    expect(serialize({ a: 1, b: ['x', true, null] })).toEqual({ a: 1, b: ['x', true, null] });
  });

  it('tags functions, typed arrays, maps, sets, dates, odd numbers, bigints and symbols', () => {
    function draw() {}
    expect(serialize({
      draw,
      anon: (() => () => {})(),
      coords: new Float32Array(6),
      m: new Map([['k', 1]]),
      s: new Set([2]),
      d: new Date(0),
      n: NaN,
      low: -Infinity,
      big: 10n,
      sym: Symbol('id'),
    })).toEqual({
      draw: { $type: 'function', name: 'draw' },
      anon: { $type: 'function', name: 'anonymous' },
      coords: { $type: 'Float32Array', length: 6 },
      m: { $type: 'Map', size: 1, entries: [['k', 1]] },
      s: { $type: 'Set', size: 1, entries: [2] },
      d: { $type: 'Date', value: '1970-01-01T00:00:00.000Z' },
      n: { $type: 'number', value: 'NaN' },
      low: { $type: 'number', value: '-Infinity' },
      big: { $type: 'bigint', value: '10' },
      sym: { $type: 'symbol', value: 'Symbol(id)' },
    });
  });

  it('names an error, a regexp, a buffer and other built-ins rather than writing them as {}', () => {
    class Boom extends Error {}
    const frame = document.createElement('div');
    expect(serialize({
      err: new Error('boom'),
      sub: new Boom('bang'),
      re: /a+/g,
      buf: new ArrayBuffer(8),
      view: new DataView(new ArrayBuffer(4)),
      weak: new WeakMap(),
      el: frame,
    })).toMatchObject({
      err: { $class: 'Error', name: 'Error', message: 'boom' },
      sub: { $class: 'Boom', name: 'Error', message: 'bang' },
      re: { $class: 'RegExp', source: 'a+', flags: 'g' },
      buf: { $class: 'ArrayBuffer', byteLength: 8 },
      view: { $class: 'DataView', byteLength: 4 },
      weak: { $class: 'WeakMap' },
      el: { $class: 'HTMLDivElement' },
    });
  });

  it('writes an object that only claims to be a map as an object', () => {
    const fake = { [Symbol.toStringTag]: 'Map', a: 1 };
    expect(serialize(fake)).toEqual({ $class: 'Map', a: 1 });
  });

  it('writes strings that look like its own markers as the strings they are', () => {
    const strings = ['[cycle]', 'NaN', '10n', 'ƒ draw', '…', '… 2 more', '[threw: x]'];
    expect(serialize(strings)).toEqual(strings);
  });

  it('marks a cycle but writes a shared reference out twice', () => {
    const shared = { v: 1 };
    const loop: Record<string, unknown> = { shared, again: shared };
    loop.self = loop;
    expect(serialize(loop)).toEqual({ shared: { v: 1 }, again: { v: 1 }, self: { $type: 'cycle' } });
  });

  it('escapes an object’s own $ keys, so a $type of its own stays data', () => {
    const out = serialize({ $type: 'circle', $$x: 1, $class: 'mine', r: 5 });
    expect(out).toEqual({ $$type: 'circle', $$$x: 1, $$class: 'mine', r: 5 });
    expect(Object.keys(out as object).map(unescapeKey)).toEqual(['$type', '$$x', '$class', 'r']);
    expect(unescapeKey('$class')).toBeNull();
  });

  it('caps depth, collection length and string length', () => {
    expect(serialize({ a: { b: { c: 1 } } }, { depth: 2 })).toEqual({ a: { b: { $type: 'depth' } } });
    expect(serialize([1, 2, 3, 4], { items: 2 })).toEqual([1, 2, { $type: 'more', count: 2 }]);
    expect(serialize({ a: 1, b: 2, c: 3 }, { items: 1 })).toEqual({ a: 1, $more: 2 });
    expect(serialize('abcdef', { chars: 3 })).toBe('abc…');
    expect(serialize('ab😀cd', { chars: 3 })).toBe('ab…');
    expect(serialize('abc😀d', { chars: 3 })).toBe('abc…');
  });

  it('reads only as many map and set entries as the cap keeps', () => {
    const m = new Map(Array.from({ length: 1000 }, (_, i) => [i, i] as const));
    const s = new Set(Array.from({ length: 1000 }, (_, i) => i));
    let pulled = 0;
    const counting = <T>(it: Iterator<T>): IterableIterator<T> => {
      const wrapped = { next: () => (pulled++, it.next()), [Symbol.iterator]: () => wrapped };
      return wrapped as IterableIterator<T>;
    };
    const entries = Map.prototype.entries;
    const values = Set.prototype.values;
    const spies = [
      vi.spyOn(Map.prototype, 'entries').mockImplementation(function (this: Map<unknown, unknown>) {
        return counting(entries.call(this)) as MapIterator<[unknown, unknown]>;
      }),
      vi.spyOn(Set.prototype, 'values').mockImplementation(function (this: Set<unknown>) {
        return counting(values.call(this)) as SetIterator<unknown>;
      }),
    ];
    try {
      expect(serialize({ m, s }, { items: 2 })).toEqual({
        m: { $type: 'Map', size: 1000, entries: [[0, 0], [1, 1], { $type: 'more', count: 998 }] },
        s: { $type: 'Set', size: 1000, entries: [0, 1, { $type: 'more', count: 998 }] },
      });
    } finally {
      for (const spy of spies) spy.mockRestore();
    }
    expect(pulled).toBeLessThanOrEqual(6);
  });

  it('writes an invalid date rather than throwing on it', () => {
    expect(serialize({ d: new Date(NaN) })).toEqual({ d: { $type: 'Date', value: 'Invalid Date' } });
  });

  it('notes the class of an instance', () => {
    class Pose { x = 1; }
    expect(serialize(new Pose())).toEqual({ $class: 'Pose', x: 1 });
  });

  it('writes a getter that throws as what it threw, and keeps the other keys', () => {
    const node = { a: 1, get broken(): number { throw new Error('not ready'); }, b: 2 };
    expect(serialize(node)).toEqual({ a: 1, broken: { $type: 'threw', value: 'Error: not ready' }, b: 2 });
  });
  it('writes an array element whose getter throws as what it threw', () => {
    const arr = [1, 2];
    Object.defineProperty(arr, 1, { get() { throw new Error('not ready'); }, enumerable: true });
    expect(serialize(arr)).toEqual([1, { $type: 'threw', value: 'Error: not ready' }]);
  });
  it('caps what a getter threw at the string limit', () => {
    const node = { get broken(): number { throw new Error('x'.repeat(50)); } };
    expect(serialize(node, { chars: 10 })).toEqual({ broken: { $type: 'threw', value: `Error: xxx…` } });
  });

  it('writes an object that only claims to be a date as an object', () => {
    const fake = { [Symbol.toStringTag]: 'Date', at: 1 };
    expect(serialize(fake)).toEqual({ $class: 'Date', at: 1 });
  });

  const F16 = (globalThis as { Float16Array?: new (n: number) => ArrayBufferView }).Float16Array;
  it.skipIf(!F16)('tags a Float16Array like every other typed array', () => {
    expect(serialize(new F16!(1000))).toEqual({ $type: 'Float16Array', length: 1000 });
  });
});

describe('serializedNumber', () => {
  it('reads a number back, finite or not', () => {
    expect(serializedNumber(serialize(2.5))).toBe(2.5);
    expect(serializedNumber(serialize(-Infinity))).toBe(-Infinity);
    expect(serializedNumber(serialize(NaN))).toBeNaN();
    expect(serializedNumber('7')).toBeNaN();
  });

  it('keeps a key named __proto__ as data', () => {
    const out = serialize(JSON.parse('{"__proto__": {"a": 1}, "b": 2}')) as Record<string, unknown>;
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
    expect(Object.hasOwn(out, '__proto__')).toBe(true);
    expect(out.b).toBe(2);
  });
});
