import { describe, it, expect, vi } from 'vitest';
import { serialize, serializedNumber, unescapeKey } from './serialize';

/** How an object's own `toStringTag` arrives, beside the `$class` it claims. */
const claimed = (tag: string) => ({ $symbols: [[{ $type: 'symbol', value: 'Symbol(Symbol.toStringTag)' }, tag]] });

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
    expect(serialize(fake)).toEqual({ $class: 'Map', a: 1, ...claimed('Map') });
  });

  it('shows what a built-in holds outside its own keys', () => {
    const form = (v: string) => { const f = new FormData(); f.append('k', v); return f; };
    const pairs = ($class: string, v: string) => ({ $class, entries: [['k', v]] });
    expect(serialize([new Number(1), new Number(NaN), new String('ab'), new String('cd'), new Boolean(true), new Boolean(false)])).toEqual([
      { $class: 'Number', value: 1 }, { $class: 'Number', value: { $type: 'number', value: 'NaN' } },
      { $class: 'String', value: 'ab' }, { $class: 'String', value: 'cd' },
      { $class: 'Boolean', value: true }, { $class: 'Boolean', value: false },
    ]);
    expect(serialize([Object(1n), Object(2n), Object(Symbol('a')), Object(Symbol('b'))])).toEqual([
      { $class: 'BigInt', value: { $type: 'bigint', value: '1' } }, { $class: 'BigInt', value: { $type: 'bigint', value: '2' } },
      { $class: 'Symbol', value: { $type: 'symbol', value: 'Symbol(a)' } }, { $class: 'Symbol', value: { $type: 'symbol', value: 'Symbol(b)' } },
    ]);
    for (const v of ['1', '2']) {
      expect(serialize(new URLSearchParams({ k: v }))).toEqual(pairs('URLSearchParams', v));
      expect(serialize(new Headers({ k: v }))).toMatchObject({ entries: [['k', v]] });
      expect(serialize(form(v))).toEqual(pairs('FormData', v));
      expect(serialize(new URL(`https://a.test/${v}`))).toEqual({ $class: 'URL', href: `https://a.test/${v}` });
      expect(serialize(new Blob([v.repeat(+v)], { type: `text/${v}` }))).toEqual({ $class: 'Blob', size: +v, type: `text/${v}` });
      expect(serialize(new File([v], `${v}.txt`))).toEqual({ $class: 'File', name: `${v}.txt`, size: 1, type: '' });
      expect(serialize(new DOMRect(+v, 0, 3, 4))).toEqual({ $class: 'DOMRect', x: +v, y: 0, width: 3, height: 4 });
      expect(serialize(new DOMPoint(+v, 0))).toEqual({ $class: 'DOMPoint', x: +v, y: 0, z: 0, w: 1 });
      expect(serialize(new DOMMatrix([1, 0, 0, 1, +v, 0]))).toEqual({ $class: 'DOMMatrix', a: 1, b: 0, c: 0, d: 1, e: +v, f: 0 });
      expect(serialize(new DOMMatrix().translate(0, 0, +v))).toMatchObject({ m11: 1, m43: +v });
    }
  });

  it('caps a collection it reads through its entries, counting the rest where the collection says how many', () => {
    const form = new FormData();
    for (const k of ['a', 'b', 'c']) form.append(k, 'long');
    expect(serialize(form, { items: 1, chars: 2 })).toMatchObject({ entries: [['a', 'lo…'], { $type: 'more' }] });
    expect(serialize(new URLSearchParams('a=1&b=2&c=3'), { items: 1 })).toMatchObject({ entries: [['a', '1'], { $type: 'more', count: 2 }] });
    expect(serialize(form, { depth: 2 })).toMatchObject({ entries: [{ $type: 'depth' }, { $type: 'depth' }, { $type: 'depth' }] });
  });

  it.each(['Number', 'String', 'Symbol', 'RegExp', 'Error', 'ArrayBuffer', 'URL', 'URLSearchParams', 'Blob', 'DOMRect', 'DOMMatrix'])(
    'writes an object that only claims to be a %s as an object', (tag) => {
      expect(serialize({ [Symbol.toStringTag]: tag, a: 1 })).toEqual({ $class: tag, a: 1, ...claimed(tag) });
    },
  );

  it('reads a boxed primitive that claims another tag', () => {
    expect(serialize(Object.assign(new Number(4), { [Symbol.toStringTag]: 'Object' })))
      .toEqual({ $class: 'Number', value: 4, ...claimed('Object') });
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
    expect(pulled).toBe(4);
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

  it('caps how many values one call writes, however often an object is shared', () => {
    const level = (of: unknown): unknown[] => Array.from({ length: 20 }, () => of);
    const grid = level(level(level(level(level({ x: 1 })))));
    const count = (v: unknown): number =>
      (typeof v === 'object' && v !== null ? Object.values(v).reduce((n: number, x) => n + count(x), 1) : 1);
    expect(count(serialize(grid))).toBeLessThan(25_000);
    expect(JSON.stringify(serialize(grid))).toContain('{"$type":"cut"}');
    expect(serialize([[1], [2], 3, 'x'], { values: 3 })).toEqual([[1], { $type: 'cut' }, 3, 'x']);
  });

  it("counts a collection's entries against the values it may write", () => {
    expect(serialize(new URLSearchParams('a=1&b=2'), { values: 1 })).toEqual({ $class: 'URLSearchParams', entries: { $type: 'cut' } });
    const map = new Map(Array.from({ length: 100 }, (_, i) => [i, i] as const));
    // Each reference stands just above the depth limit, where every entry is written as a tag.
    const refs = Array.from({ length: 50 }, () => [Array.from({ length: 100 }, () => [map])]);
    const tags = JSON.stringify(serialize([refs])).match(/"\$type"/g)!;
    expect(tags.length).toBeGreaterThan(5_000);
    expect(tags.length).toBeLessThan(16_000);
    const symbols = Object.fromEntries(Array.from({ length: 5 }, (_, i) => [Symbol(i), i]));
    expect(serialize([symbols, []], { values: 5 })).toMatchObject([{ $symbols: { length: 5 } }, { $type: 'cut' }]);
  });

  it('caps every string an app supplies: descriptions, digits, names and keys', () => {
    const long = 'x'.repeat(50);
    const cut = `${'x'.repeat(20)}…`;
    const chars = 20;
    const named = Object.defineProperty(() => {}, 'name', { value: long });
    const Long = Object.defineProperty(class { a = 1; }, 'name', { value: long });
    expect(serialize([Symbol(long), 10n ** 40n, named, new Long(), { [Symbol.toStringTag]: long }], { chars })).toEqual([
      { $type: 'symbol', value: `Symbol(${cut})` },
      { $type: 'bigint', value: `1${'0'.repeat(19)}…` },
      { $type: 'function', name: cut },
      { $class: cut, a: 1 },
      { $class: cut, ...claimed(cut) },
    ]);
    expect(serialize({ [`${'x'.repeat(19)}😀z`]: 1 }, { chars })).toEqual({ [`${'x'.repeat(19)}…`]: 1 });
    const dollar = serialize({ [`$${long}`]: 1 }, { chars }) as object;
    expect(Object.keys(dollar).map(unescapeKey)).toEqual([`$${'x'.repeat(19)}…`]);
  });

  it('names a typed array by its real kind, whatever the string limit or a tag of its own', () => {
    expect(serialize([new Uint8Array(2), new Uint8ClampedArray(3)], { chars: 5 }))
      .toEqual([{ $type: 'Uint8Array', length: 2 }, { $type: 'Uint8ClampedArray', length: 3 }]);
    const mine = Object.defineProperty(new Uint8Array(2), Symbol.toStringTag, { value: 'DataView' });
    expect(serialize(mine)).toEqual({ $type: 'Uint8Array', length: 2 });
  });

  it('keeps every entry whose key reads the same once cut', () => {
    const long = 'x'.repeat(30);
    expect(serialize({ [`${long}a`]: 1, [`${long}b`]: 2, [`${long}c`]: 3 }, { chars: 20 })).toEqual({
      [`${'x'.repeat(20)}…`]: 1, [`${'x'.repeat(20)}… (2)`]: 2, [`${'x'.repeat(20)}… (3)`]: 3,
    });
    expect(serialize(Object.assign(new Number(1), { value: 'mine' }))).toEqual({ $class: 'Number', value: 1, 'value (2)': 'mine' });
  });

  it('leaves a key that fits the limit its own name, whichever comes first', () => {
    const expected = { 'abc…': 2, 'abc… (2)': 1 };
    expect(serialize({ 'abc😀def': 1, 'abc…': 2 }, { chars: 4 })).toEqual(expected);
    expect(serialize({ 'abc…': 2, 'abc😀def': 1 }, { chars: 4 })).toEqual(expected);
    expect(serialize(Object.assign(new Number(1), { value: 'mine', 'value (2)': 'two' })))
      .toEqual({ $class: 'Number', value: 1, 'value (3)': 'mine', 'value (2)': 'two' });
  });

  it('writes enumerable symbol keys as pairs, counted with the string keys against the cap', () => {
    const [a, b] = [Symbol('meta'), Symbol('meta')];
    const tag = { $type: 'symbol', value: 'Symbol(meta)' };
    const node = { x: 1, $symbols: 'mine', [a]: { deep: true }, get [b](): number { throw new Error('not ready'); } };
    Object.defineProperty(node, Symbol('hidden'), { value: 1 });
    expect(serialize(node)).toEqual({
      x: 1, $$symbols: 'mine', $symbols: [[tag, { deep: true }], [tag, { $type: 'threw', value: 'Error: not ready' }]],
    });
    expect(serialize(node, { items: 3 })).toEqual({ x: 1, $$symbols: 'mine', $symbols: [[tag, { deep: true }]], $more: 1 });
    expect(serialize(node, { items: 1 })).toEqual({ x: 1, $more: 3 });
  });

  it('writes an object that only claims to be a date as an object', () => {
    const fake = { [Symbol.toStringTag]: 'Date', at: 1 };
    expect(serialize(fake)).toEqual({ $class: 'Date', at: 1, ...claimed('Date') });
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
