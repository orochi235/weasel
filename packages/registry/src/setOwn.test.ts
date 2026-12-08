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
});
