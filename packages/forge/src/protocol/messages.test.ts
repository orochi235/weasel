import { describe, expect, it } from 'vitest';
import { sameKnob } from '../route/url';
import { configKey } from './messages';

describe('configKey', () => {
  it('writes a built-in made in another realm as it writes this one\'s', async () => {
    const { runInNewContext } = await import('node:vm');
    const make = '({ d: new Date(1), r: /a/g, m: new Map([["a", 1]]), s: new Set([1]), b: new Uint8Array([1]).buffer, v: new DataView(new ArrayBuffer(1)) })';
    const other = runInNewContext(make) as { d: Date };
    expect(other.d instanceof Date).toBe(false);
    const own = { d: new Date(1), r: /a/g, m: new Map([['a', 1]]), s: new Set([1]), b: new Uint8Array([1]).buffer, v: new DataView(new ArrayBuffer(1)) };
    expect(configKey(other)).toBe(configKey(own));
  });

  it('distinguishes shared references and retains the key across a port clone', () => {
    const selected = { label: 'A' };
    const shared = { selected, items: [selected] };
    expect(configKey(shared)).toBe(configKey(structuredClone(shared)));
    expect(configKey(shared)).toBe(configKey({ items: [selected], selected }));
    expect(configKey(shared)).not.toBe(configKey({ ...shared, selected: { ...selected } }));
  });
  it('writes the contents of a Map, a Set, a RegExp, a buffer, and a typed array', () => {
    const apart: [unknown, unknown][] = [
      [new Map([['a', 1]]), new Map([['a', 2]])],
      [new Set([1]), new Set([2])],
      [/a/, /b/],
      [new Uint8Array([1]).buffer, new Uint8Array([2]).buffer],
      [new Float32Array([1]), new Float32Array([2])],
      [new Float32Array([1]), new Int8Array([1])],
      [new Float32Array([1]), { 0: 1 }],
      [new DataView(new Uint8Array([1]).buffer), new DataView(new Uint8Array([2]).buffer)],
      [new Date(0), new Date(1)],
      [new Date(Number.NaN), null],
    ];
    for (const [a, b] of apart) expect(configKey({ m: a })).not.toBe(configKey({ m: b }));
    expect(configKey({ m: new Map([['a', 1]]) })).toBe(configKey({ m: new Map([['a', 1]]) }));
  });

  it('tells views of the same members apart by where each sits in its buffer, and by which share one', () => {
    const packet = new Uint8Array([0, 0, 7, 8]).buffer;
    const tight = new Uint8Array([7, 8]);
    expect(configKey(new DataView(packet, 2, 2))).not.toBe(configKey(new DataView(tight.buffer)));
    expect(configKey(new Uint8Array(packet, 2))).not.toBe(configKey(tight));
    expect(configKey(new Uint8Array(packet, 2))).toBe(configKey(structuredClone(new Uint8Array(packet, 2))));
    const shared = { a: new Uint8Array(packet, 0, 2), b: new Uint8Array(packet, 2) };
    const separate = { a: new Uint8Array(packet.slice(0), 0, 2), b: new Uint8Array(packet.slice(0), 2) };
    expect(configKey(shared)).not.toBe(configKey(separate));
    expect(configKey(shared)).toBe(configKey(structuredClone(shared)));
    expect(sameKnob(new Uint8Array(packet, 2), tight)).toBe(true);
  });

  it('keeps an object with a `$type` key apart from a tag', () => {
    expect(configKey({ n: { $type: 'number', value: 'NaN' } })).not.toBe(configKey({ n: Number.NaN }));
    expect(configKey({ m: { $type: 'set', value: [1] } })).not.toBe(configKey({ m: new Set([1]) }));
  });

  it('keeps an `undefined` member of a list, a Map, or a Set apart from `null`', () => {
    expect(configKey({ items: [undefined] })).not.toBe(configKey({ items: [null] }));
    expect(configKey({ m: new Map([['a', undefined]]) })).not.toBe(configKey({ m: new Map([['a', null]]) }));
    expect(configKey({ s: new Set([undefined]) })).not.toBe(configKey({ s: new Set([null]) }));
    expect(configKey({ items: [undefined] })).toBe(configKey({ items: [undefined] }));
  });
});

it('keys signed zeros, explicit clears, holes, and named array properties separately', () => {
  const pairs: [unknown, unknown][] = [
    [{ x: 0 }, { x: -0 }],
    [{}, { x: undefined }],
    [Array.from({ length: 1 }), Array(1)],
    [[1], Object.assign([1], { label: 'one' })],
  ];
  for (const [a, b] of pairs) {
    expect(configKey(a)).not.toBe(configKey(b));
    expect(configKey(b)).toBe(configKey(structuredClone(b)));
  }
});
