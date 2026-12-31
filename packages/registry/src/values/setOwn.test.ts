import { describe, expect, it } from 'vitest';
import { setOwn } from './setOwn';

describe('setOwn', () => {
  it('sets `__proto__` as an own key, leaving the prototype alone', () => {
    const r: Record<string, number> = {};
    setOwn(r, '__proto__', 1);
    expect(Object.getPrototypeOf(r)).toBe(Object.prototype);
    expect(Object.keys(r)).toEqual(['__proto__']);
    expect(r['__proto__']).toBe(1);
    setOwn(r, '__proto__', 2);
    expect(JSON.stringify(r)).toBe('{"__proto__":2}');
  });

  it('writes an existing key of a sealed record', () => {
    const r = Object.seal({ x: 1 });
    setOwn(r, 'x', 2);
    expect(r.x).toBe(2);
    expect(() => setOwn(Object.freeze({ x: 1 }), 'x', 2)).toThrow(TypeError);
  });

  it('writes an existing key as assignment does, keeping its attributes', () => {
    const r: Record<string, unknown> = {};
    Object.defineProperty(r, 'hidden', { value: 1, writable: true, enumerable: false, configurable: true });
    setOwn(r, 'hidden', 2);
    expect(Object.getOwnPropertyDescriptor(r, 'hidden')).toEqual({ value: 2, writable: true, enumerable: false, configurable: true });

    Object.defineProperty(r, 'fixed', { value: 1, writable: false, enumerable: true, configurable: true });
    expect(() => setOwn(r, 'fixed', 2)).toThrow(TypeError);
    expect(r.fixed).toBe(1);

    let written: unknown;
    Object.defineProperty(r, 'accessor', { get: () => written, set: (v) => { written = v; }, enumerable: true, configurable: true });
    setOwn(r, 'accessor', 3);
    expect(written).toBe(3);
    expect(Object.getOwnPropertyDescriptor(r, 'accessor')!.set).toBeDefined();
  });
});
