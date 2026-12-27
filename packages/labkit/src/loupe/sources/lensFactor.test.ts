import { describe, expect, it } from 'vitest';
import { lensFactor, lensMirror, mirrorTransform } from './lensAim';

describe('lensFactor', () => {
  it('draws each source px at factor × source scale ÷ slot scale, per axis', () => {
    expect(lensFactor(4, { x: 1, y: 1 }, { x: 1, y: 1 })).toEqual({ x: 4, y: 4 });
    expect(lensFactor(4, { x: 0.5, y: 1 }, { x: 1, y: 0.25 })).toEqual({ x: 2, y: 16 });
  });

  it('counts an axis a transform flattens, on either side, as unscaled', () => {
    expect(lensFactor(4, { x: 0, y: 2 }, { x: 1, y: 0 })).toEqual({ x: 4, y: 4 });
  });
});

describe('lensMirror', () => {
  it.each([
    ['the source', { x: -1, y: 1 }, { x: 1, y: 1 }, 'scale(-1, 1)'],
    ['the slot', { x: 1, y: 1 }, { x: 2, y: -0.5 }, 'scale(1, -1)'],
    ['neither, both being reflected alike', { x: -1, y: -2 }, { x: -1, y: -1 }, ''],
    ['neither, one being flattened', { x: 0, y: 1 }, { x: -1, y: 1 }, ''],
  ])('mirrors where a reflection runs only one of them backward: %s', (_, source, slot, css) => {
    expect(mirrorTransform(lensMirror(source, slot))).toBe(css);
  });
});
