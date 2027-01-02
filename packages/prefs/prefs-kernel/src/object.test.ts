import { describe, expect, it } from 'vitest';
import { prefObjectBase, prefObjectField, prefObjectOf, prefObjectWithField } from './object';
import type { PrefObject } from './schema';

const stroke: PrefObject = {
  kind: 'object', name: 'Stroke', description: '', default: { paint: '#000', width: 1 },
  children: {
    paint: { kind: 'string', name: 'Paint', description: '', default: '#000' },
    width: { kind: 'number', name: 'Width', description: '', default: 1 },
  },
};

describe('prefObjectWithField', () => {
  it('leaves a scalar field alone when clearing a field inside it that it cannot hold', () => {
    expect(prefObjectWithField(stroke, { nib: 4, width: 2 }, 'nib.angle', undefined)).toEqual({ nib: 4, width: 2 });
  });

  it('sets one field of the object held, leaving the object it was given alone', () => {
    const held = { paint: '#f00', width: 2 };
    expect(prefObjectWithField(stroke, held, 'width', 3)).toEqual({ paint: '#f00', width: 3 });
    expect(held.width).toBe(2);
  });

  it('starts from the leaf\'s default where nothing is held, so the object is whole', () => {
    expect(prefObjectWithField(stroke, undefined, 'width', 2)).toEqual({ paint: '#000', width: 2 });
    expect(stroke.default).toEqual({ paint: '#000', width: 1 });
  });

  it('lifts a scalar through `fromScalar` where the leaf has one, and starts from the default where it has none', () => {
    const lifted: PrefObject = { ...stroke, fromScalar: (v) => ({ paint: v, width: 5 }) };
    expect(prefObjectWithField(lifted, '#0f0', 'width', 2)).toEqual({ paint: '#0f0', width: 2 });
    expect(prefObjectWithField(stroke, '#0f0', 'width', 2)).toEqual({ paint: '#000', width: 2 });
  });

  it('starts from nothing where the default is no object', () => {
    expect(prefObjectWithField({ ...stroke, default: undefined }, undefined, 'width', 2)).toEqual({ width: 2 });
  });

  it('drops a field set to undefined, and holds no key for it', () => {
    const next = prefObjectWithField(stroke, { paint: '#f00', width: 2 }, 'width', undefined);
    expect(next).toEqual({ paint: '#f00' });
    expect('width' in next).toBe(false);
  });
});

describe('a dotted field of an object leaf', () => {
  it('reads and sets a field of a field, making the object on the way', () => {
    const held = { width: 2, nib: { angle: 1, ratio: 0.5 } };
    expect(prefObjectField(held, 'nib.angle')).toBe(1);
    expect(prefObjectField(held, 'trim.end')).toBeUndefined();
    expect(prefObjectWithField(stroke, held, 'nib.angle', 2)).toEqual({ width: 2, nib: { angle: 2, ratio: 0.5 } });
    expect(prefObjectWithField(stroke, held, 'trim.end', 0.4)).toEqual({ ...held, trim: { end: 0.4 } });
    expect(held.nib.angle).toBe(1);
  });

  it('drops an object a cleared field leaves empty', () => {
    expect(prefObjectWithField(stroke, { width: 2, trim: { end: 0.4 } }, 'trim.end', undefined)).toEqual({ width: 2 });
    expect(prefObjectWithField(stroke, { width: 2, trim: { start: 0.1, end: 0.4 } }, 'trim.end', undefined))
      .toEqual({ width: 2, trim: { start: 0.1 } });
  });
});

describe('a field named like an Object.prototype member', () => {
  it('reads as absent from an object that does not hold it', () => {
    expect(prefObjectField({ width: 2 }, 'constructor')).toBeUndefined();
    expect(prefObjectField({ width: 2 }, 'toString.name')).toBeUndefined();
  });

  it('sets a field of a field without starting from the inherited member', () => {
    expect(prefObjectWithField(stroke, { width: 2 }, 'constructor.x', 1)).toEqual({ width: 2, constructor: { x: 1 } });
  });
});

describe('prefObjectBase', () => {
  const lifting: PrefObject = { ...stroke, fromScalar: (w) => ({ width: w as number }) };

  it('lifts a held scalar, and starts from the default where nothing is held', () => {
    expect(prefObjectBase(lifting, 3)).toEqual({ width: 3 });
    expect(prefObjectBase(lifting, undefined)).toEqual(stroke.default);
    expect(prefObjectWithField(lifting, undefined, 'paint', '#f00')).toEqual({ paint: '#f00', width: 1 });
  });
});

describe('prefObjectBase over a value that is not a plain object', () => {
  it('lifts an array or a class instance through `fromScalar`, as repair reads it, rather than spreading it', () => {
    const padding: PrefObject = {
      kind: 'object', name: 'Padding', description: '', default: { top: 0, bottom: 0 },
      children: { top: { kind: 'number', name: 'Top', description: '', default: 0 }, bottom: { kind: 'number', name: 'Bottom', description: '', default: 0 } },
      fromScalar: (v) => ({ top: (v as number[])[0], bottom: (v as number[])[1] }),
    };
    expect(prefObjectWithField(padding, [4, 8], 'top', 5)).toEqual({ top: 5, bottom: 8 });
    expect(prefObjectWithField(stroke, new Date(0), 'width', 2)).toEqual({ paint: '#000', width: 2 });
    expect(prefObjectField([4, 8] as unknown as Record<string, unknown>, '0')).toBeUndefined();
  });
});

describe('a scalar fromScalar refuses', () => {
  const lifting: PrefObject = {
    ...stroke,
    fromScalar: (held) => {
      if (typeof held !== 'number') throw new TypeError('not a width');
      return { paint: '#000', width: held };
    },
  };

  it('starts from the leaf’s default, as repair reads it', () => {
    expect(prefObjectBase(lifting, 'thick')).toEqual({ paint: '#000', width: 1 });
    expect(prefObjectWithField(lifting, 'thick', 'width', 3)).toEqual({ paint: '#000', width: 3 });
    expect(prefObjectBase(lifting, 4)).toEqual({ paint: '#000', width: 4 });
  });
});

describe('prefObjectOf', () => {
  const lifts: PrefObject = { ...stroke, fromScalar: (v) => ({ paint: v }) };

  it('reads a held object as itself and a held scalar as what it lifts to', () => {
    const held = { width: 2 };
    expect(prefObjectOf(lifts, held)).toBe(held);
    expect(prefObjectOf(lifts, '#f00')).toEqual({ paint: '#f00' });
  });

  it('reads nothing where nothing is held, or a scalar the leaf does not lift', () => {
    expect(prefObjectOf(lifts, undefined)).toBeUndefined();
    expect(prefObjectOf(stroke, '#f00')).toBeUndefined();
  });
});

it('preserves an empty ancestor when clearing an absent field', () => {
  const held = { a: { b: {} } };
  expect(prefObjectWithField(stroke, held, 'a.b.c', undefined)).toBe(held);
  expect(prefObjectWithField(stroke, { a: { b: { c: true } } }, 'a.b.c', undefined)).toEqual({});
});
