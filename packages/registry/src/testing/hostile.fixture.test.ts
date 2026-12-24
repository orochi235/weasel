import { describe, expect, it } from 'vitest';
import { mutate, ownObject, prototypePolluted } from './hostile.fixture';

describe('mutate', () => {
  it('duplicates a field or a root holding undefined', () => {
    expect(mutate({ a: undefined, b: 1 }, ['a'], { op: 'duplicate' })).toEqual({ a: [undefined, undefined], b: 1 });
    expect(mutate(undefined, [], { op: 'duplicate' })).toEqual([undefined, undefined]);
  });

  it('leaves every value beside the one it changes as it was', () => {
    const beside = { a: undefined, nan: Number.NaN, inf: Number.POSITIVE_INFINITY, zero: -0, list: [undefined, 1], bytes: new Uint8Array([1, 2]) };
    expect(mutate({ ...beside, b: 1 }, ['b'], { op: 'retype', to: 'one' })).toStrictEqual({ ...beside, b: 'one' });
    const own = ownObject([['__proto__', { x: 1 }], ['b', 1]]);
    expect(mutate(own, ['b'], { op: 'drop' })).toStrictEqual(ownObject([['__proto__', { x: 1 }]]));
  });

  it('changes a sub-object shared by two fields at one path alone, and never the original', () => {
    const shared = { n: 1 };
    expect(mutate({ a: shared, b: shared }, ['a', 'n'], { op: 'retype', to: 2 })).toEqual({ a: { n: 2 }, b: { n: 1 } });
    expect(shared).toEqual({ n: 1 });
  });
});

describe('prototypePolluted', () => {
  it('sees a member overwritten or a symbol added, and nothing once each is undone', () => {
    const proto = Object.prototype as unknown as Record<PropertyKey, unknown>;
    const toString = Object.getOwnPropertyDescriptor(Object.prototype, 'toString')!;
    expect(prototypePolluted()).toBe(false);
    try {
      proto.toString = () => 'junk';
      expect(prototypePolluted()).toBe(true);
    } finally {
      Object.defineProperty(Object.prototype, 'toString', toString);
    }
    expect(prototypePolluted()).toBe(false);
    try {
      Object.defineProperty(Object.prototype, 'toString', { ...toString, enumerable: true });
      expect(prototypePolluted()).toBe(true);
    } finally {
      Object.defineProperty(Object.prototype, 'toString', toString);
    }
    expect(prototypePolluted()).toBe(false);
    const key = Symbol('polluted');
    try {
      proto[key] = 1;
      expect(prototypePolluted()).toBe(true);
    } finally {
      delete proto[key];
    }
    expect(prototypePolluted()).toBe(false);
  });
});
