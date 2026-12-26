import { describe, expect, it } from 'vitest';
import { lensFactor } from './lensAim';

describe('lensFactor', () => {
  it('draws each source px at factor × source scale ÷ slot scale, per axis', () => {
    expect(lensFactor(4, { x: 1, y: 1 }, { x: 1, y: 1 })).toEqual({ x: 4, y: 4 });
    expect(lensFactor(4, { x: 0.5, y: 1 }, { x: 1, y: 0.25 })).toEqual({ x: 2, y: 16 });
  });

  it('counts an axis a transform flattens, on either side, as unscaled', () => {
    expect(lensFactor(4, { x: 0, y: 2 }, { x: 1, y: 0 })).toEqual({ x: 4, y: 4 });
  });
});
