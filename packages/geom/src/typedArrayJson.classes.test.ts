import { describe, expect, it } from 'vitest';
import { reviveTypedArrays, tagTypedArrays, typedArrayReplacer } from './typedArrayJson';

class Raw {
  __raw = 5;
}
class Tagged {
  __ta = 'f32';
  data = [1, 2];
}
class TaggedRaw {
  __raw = 5;
  get [Symbol.toStringTag]() {
    return 'TaggedRaw';
  }
}
class Holder {
  path = new Float32Array([1.5, 2]);
}

const viaCopy = (v: unknown) => reviveTypedArrays(JSON.parse(JSON.stringify(tagTypedArrays(v))));
const viaReplacer = (v: unknown) => reviveTypedArrays(JSON.parse(JSON.stringify(v, typedArrayReplacer)));

describe('tagTypedArrays on class instances', () => {
  it('wraps an instance shaped like a wrapper, as the replacer does', () => {
    expect(viaCopy({ t: new Raw() })).toEqual({ t: { __raw: 5 } });
    expect(viaReplacer({ t: new Raw() })).toEqual({ t: { __raw: 5 } });
  });

  it('wraps an instance with a string tag of its own shaped like a wrapper', () => {
    expect(viaCopy({ t: new TaggedRaw() })).toEqual({ t: { __raw: 5 } });
    expect(viaReplacer({ t: new TaggedRaw() })).toEqual({ t: { __raw: 5 } });
  });

  it('wraps an instance shaped like a tagged array, as the replacer does', () => {
    const out = viaCopy({ t: new Tagged() }) as { t: unknown };
    expect(out.t).not.toBeInstanceOf(Float32Array);
    expect(out.t).toEqual({ __ta: 'f32', data: [1, 2] });
    expect(viaReplacer({ t: new Tagged() })).toEqual(out);
  });

  it('tags a typed array held by an instance', () => {
    const out = viaCopy({ h: new Holder() }) as { h: { path: unknown } };
    expect(out.h.path).toBeInstanceOf(Float32Array);
    expect(viaReplacer({ h: new Holder() })).toEqual(out);
  });

  it("writes what an object's toJSON answers", () => {
    const d = new Date(0);
    expect(tagTypedArrays({ d })).toEqual({ d: d.toJSON() });
    expect(tagTypedArrays({ v: { toJSON: () => new Float32Array([3]) } })).toEqual({ v: { __ta: 'f32', data: [3] } });
  });

  it('calls a toJSON once, as JSON.stringify does', () => {
    const self = { n: 1, toJSON() { return this; } };
    expect(viaCopy({ v: self })).toEqual({ v: { n: 1 } });
    expect(viaReplacer({ v: self })).toEqual({ v: { n: 1 } });
    const dated = { toJSON: () => new Date(0) };
    expect(viaCopy({ v: dated })).toEqual({ v: {} });
    expect(viaReplacer({ v: dated })).toEqual({ v: {} });
  });

  it('writes a typed array with a toJSON of its own as that toJSON answers, as the replacer does', () => {
    class Bytes extends Uint8Array {
      toJSON() { return { bytes: [...this] }; }
    }
    const b = new Bytes([1, 2]);
    expect(viaCopy({ b })).toEqual({ b: { bytes: [1, 2] } });
    expect(viaReplacer({ b })).toEqual({ b: { bytes: [1, 2] } });
  });

  it('wraps an object whose only key JSON writes is __raw, as the replacer does', () => {
    const v = { __raw: 1, note: undefined, f: () => 0, gone: { toJSON: () => undefined } };
    expect(viaCopy({ v })).toEqual({ v: { __raw: 1 } });
    expect(viaReplacer({ v })).toEqual({ v: { __raw: 1 } });
  });
});

it('escapes tags formed by child JSON conversions', () => {
  const value = { __ta: 'u8', data: { toJSON: () => [1, 2] } };
  const encoded = JSON.stringify(value, typedArrayReplacer);
  expect(reviveTypedArrays(JSON.parse(encoded))).toEqual({ __ta: 'u8', data: [1, 2] });
  expect(encoded).toBe(JSON.stringify(tagTypedArrays(value)));
});

it('calls toJSON once when its result resembles a wrapper', () => {
  class RawWithJSON {
    __raw = 42;
    toJSON() { return 7; }
  }
  const value = { toJSON: () => new RawWithJSON() };
  const encoded = JSON.stringify(value, typedArrayReplacer);
  expect(reviveTypedArrays(JSON.parse(encoded))).toEqual({ __raw: 42 });
  expect(encoded).toBe(JSON.stringify(tagTypedArrays(value)));
});

it('writes boxed metadata as JSON scalars', () => {
  const value = { title: new String('roads'), width: new Number(5), visible: new Boolean(false) };
  expect(JSON.stringify(tagTypedArrays(value))).toBe(JSON.stringify(value));
  expect(JSON.stringify(value, typedArrayReplacer)).toBe(JSON.stringify(value));
});

const F16 = (globalThis as unknown as { Float16Array?: typeof Float32Array }).Float16Array;

it.skipIf(!F16)('tags a Float16Array and reads it back as one', () => {
  const h = new F16!([1, -0, Number.NaN, Infinity]);
  const out = viaReplacer({ h }) as { h: unknown };
  expect(out.h).toBeInstanceOf(F16!);
  expect(out.h).toEqual(h);
  expect(viaCopy({ h })).toEqual(out);
});

describe('an object with a primitive type as its own string tag', () => {
  const tagged = (tag: string) => new (class { v = 1; get [Symbol.toStringTag]() { return tag; } })();
  it.each(['Number', 'String', 'Boolean', 'BigInt'])('is copied by its keys under the tag %s', (tag) => {
    const value = { f: tagged(tag) };
    expect(JSON.stringify(tagTypedArrays(value))).toBe('{"f":{"v":1}}');
    expect(JSON.stringify(value, typedArrayReplacer)).toBe('{"f":{"v":1}}');
  });

  it('still writes a boxed primitive of a subclass with a tag of its own as its value', () => {
    class Width extends Number {
      get [Symbol.toStringTag]() { return 'Width'; }
    }
    const value = { w: new Width(5) };
    expect(JSON.stringify(tagTypedArrays(value))).toBe(JSON.stringify(value));
    expect(JSON.stringify(value, typedArrayReplacer)).toBe('{"w":5}');
  });

  it('still refuses a boxed BigInt, as JSON.stringify does', () => {
    expect(() => tagTypedArrays({ n: Object(1n) })).toThrow(TypeError);
  });
});

const rawJSON = (JSON as { rawJSON?: (text: string) => object }).rawJSON;

it.skipIf(!rawJSON)('writes a JSON.rawJSON value as its raw text', () => {
  const value = { id: rawJSON!('12345678901234567890'), list: [rawJSON!('1e400')] };
  expect(JSON.stringify(value, typedArrayReplacer)).toBe(JSON.stringify(value));
  expect(JSON.stringify(tagTypedArrays(value))).toBe('{"id":12345678901234567890,"list":[1e400]}');
});
