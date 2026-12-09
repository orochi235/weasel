import { describe, expect, it } from 'vitest';
import { axesOf } from './axes';

describe('axesOf', () => {
  it('reads a field named like an Object.prototype member only where the value holds it', () => {
    const a = axesOf({ constructor: 1, toString: 2 })!;
    expect(a.to({ constructor: 3, toString: 4 })).toEqual([3, 4]);
    expect(a.add({} as never, [1, 1])).toEqual({ constructor: NaN, toString: NaN });
    const proto = axesOf(JSON.parse('{"__proto__": 1, "x": 2}') as Record<string, number>)!;
    const out = proto.from([5, 6]) as Record<string, number>;
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
    expect(Object.hasOwn(out, '__proto__') && out.x).toBe(6);
  });

  it('reads a number as one axis', () => {
    const a = axesOf(3)!;
    expect(a.count).toBe(1);
    expect(a.to(3)).toEqual([3]);
    expect(a.from([4])).toBe(4);
  });

  it('reads a number array as one axis per entry', () => {
    const a = axesOf([1, 2, 3])!;
    expect(a.count).toBe(3);
    expect(a.from([4, 5, 6])).toEqual([4, 5, 6]);
  });

  it('reads an object of numeric fields in key order, and rebuilds it', () => {
    const a = axesOf({ y: 2, x: 1 })!;
    expect(a.count).toBe(2);
    expect(a.to({ x: 1, y: 2 })).toEqual([1, 2]);
    expect(a.from([5, 6])).toEqual({ x: 5, y: 6 });
  });

  it("names an object's axes by its fields, and gives a number or an array none", () => {
    expect(axesOf({ y: 2, x: 1 })!.names).toEqual(['x', 'y']);
    expect(axesOf(3)!.names).toBeUndefined();
    expect(axesOf([1, 2])!.names).toBeUndefined();
  });

  it("keeps an array's count from its sample when its owner resizes that array later", () => {
    const sample = [1, 2];
    const a = axesOf(sample)!;
    sample.push(3);
    const out = [9, 9, 9];
    a.write([4, 5], out, 0);
    expect(out).toEqual([4, 5, 9]);
    expect(a.from([6, 7, 8])).toEqual([6, 7]);
    expect(a.add([1, 1], [1, 1, 1])).toEqual([2, 2]);
  });

  it('reads its axes from a given offset into a longer array', () => {
    expect(axesOf(0)!.from([9, 4, 9], 1)).toBe(4);
    expect(axesOf([0, 0])!.from([9, 9, 5, 6, 9], 2)).toEqual([5, 6]);
    expect(axesOf({ y: 0, x: 0 })!.from([9, 5, 6], 1)).toEqual({ x: 5, y: 6 });
  });

  it('returns null for anything else', () => {
    expect(axesOf({ x: 1, label: 'a' })).toBeNull();
    expect(axesOf({ x: { y: 1 } })).toBeNull();
    expect(axesOf('a')).toBeNull();
    expect(axesOf(null)).toBeNull();
  });

  it('returns null for an array or an object with no axes, as for any shape it cannot move', () => {
    expect(axesOf([])).toBeNull();
    expect(axesOf({})).toBeNull();
  });

  it('returns null for a typed array, which is not a plain array or object', () => {
    expect(axesOf(new Float32Array([1, 2]))).toBeNull();
  });

  it('gives two values the same shape only when their axes line up', () => {
    const shape = (v: unknown) => axesOf(v)!.shape;
    expect(shape({ y: 2, x: 1 })).toBe(shape({ x: 3, y: 4 }));
    expect(shape({ x: 1, y: 2 })).not.toBe(shape({ x: 1, z: 2 }));
    expect(shape([1, 2])).not.toBe(shape([1, 2, 3]));
    expect(shape(1)).not.toBe(shape([1]));
  });
});
