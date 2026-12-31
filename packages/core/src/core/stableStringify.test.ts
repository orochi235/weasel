import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { stableStringify } from './stableStringify';

describe('stableStringify', () => {
  it('writes equal objects with differently ordered keys as one string', () => {
    expect(stableStringify({ b: 1, a: { d: 2, c: [3, { f: 4, e: 5 }] } })).toBe(
      stableStringify({ a: { c: [3, { e: 5, f: 4 }], d: 2 }, b: 1 }),
    );
  });

  it('keeps array order', () => {
    expect(stableStringify([2, 1])).not.toBe(stableStringify([1, 2]));
  });

  it('writes what JSON writes for dates, and leaves out undefined and function members', () => {
    const value = { d: new Date(0), u: undefined, f: () => 1, list: [1] };
    expect(stableStringify(value)).toBe(JSON.stringify({ d: new Date(0), list: [1] }));
  });

  it('tells an undefined, a function or a symbol in an array from null', () => {
    expect(stableStringify([undefined])).not.toBe(stableStringify([null]));
    expect(stableStringify(new Array(1))).toBe(stableStringify([undefined]));
    expect(stableStringify([() => 1, Symbol('s'), undefined])).toBe('[{"$type":"undefined"},{"$type":"undefined"},{"$type":"undefined"}]');
  });

  it('writes a Map or a Set by its contents, in any insertion order', () => {
    expect(stableStringify(new Map([['a', 1]]))).not.toBe(stableStringify(new Map()));
    expect(stableStringify(new Set([1]))).not.toBe(stableStringify(new Set([2])));
    expect(stableStringify(new Map())).not.toBe(stableStringify(new Set()));
    expect(stableStringify(new Map<string, unknown>([['b', { y: 1, x: 2 }], ['a', 1]]))).toBe(stableStringify(new Map<string, unknown>([['a', 1], ['b', { x: 2, y: 1 }]])));
    expect(stableStringify(new Map([['a', 1]]))).toBe('{"$type":"Map","size":1,"entries":[["a",1]]}');
    expect(stableStringify(new Set([2, 1]))).toBe(stableStringify(new Set([1, 2])));
  });

  it('reads collections and boxed primitives from another realm', () => {
    const foreign: unknown = runInNewContext('[new Map([[1, 2]]), new Set([3]), Object(4), Object("text"), Object(false), Object(5n)]');
    expect(stableStringify(foreign)).toBe(stableStringify([new Map([[1, 2]]), new Set([3]), 4, 'text', false, 5n]));
  });

  it('tells NaN, each infinity, and null apart', () => {
    const written = [NaN, Infinity, -Infinity, null].map((v) => stableStringify({ a: v }));
    expect(new Set(written).size).toBe(4);
    expect(written[0]).toBe('{"a":{"$type":"number","value":"NaN"}}');
  });

  it('writes a value JSON writes nothing for as a string no JSON reads as', () => {
    for (const v of [undefined, () => 1, Symbol('s'), { toJSON: () => undefined }]) {
      expect(stableStringify(v)).toBe('undefined');
    }
  });

  it('writes a bigint as a marker instead of throwing, and tells two apart', () => {
    expect(stableStringify({ n: 10n })).toBe('{"n":{"$type":"bigint","value":"10"}}');
    expect(stableStringify(10n)).not.toBe(stableStringify(11n));
  });

  it('never writes a real object as a tag', () => {
    expect(stableStringify({ $type: 'bigint', value: '10' })).not.toBe(stableStringify(10n));
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(stableStringify({ self: { $type: 'cycle' } })).not.toBe(stableStringify(loop));
    const wrapped = { $type: 'object', value: { a: 1 } };
    expect(stableStringify(wrapped)).not.toBe(stableStringify({ a: 1 }));
    expect(stableStringify({ $type: 'object', value: wrapped })).not.toBe(stableStringify(wrapped));
  });

  it('distinguishes which ancestor a cycle points to', () => {
    const first: { child: { back?: unknown } } = { child: {} };
    const second: { child: { back?: unknown } } = { child: {} };
    first.child.back = first;
    second.child.back = second.child;
    expect(stableStringify(first)).not.toBe(stableStringify(second));
  });

  it('writes a cycle as a marker instead of throwing, and a shared reference out twice', () => {
    const shared = { v: 1 };
    const loop: Record<string, unknown> = { shared, again: shared };
    loop.self = loop;
    expect(stableStringify(loop)).toBe('{"again":{"v":1},"self":{"$type":"cycle","up":0},"shared":{"v":1}}');
  });
});
