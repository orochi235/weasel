import { describe, expect, it } from 'vitest';
import { sameGuide } from './sameGuide';
import type { Guide } from './types';

const g: Guide = { id: 'g', axis: 'x', offset: 10 };

describe('sameGuide', () => {
  it('counts a field set to undefined as absent', () => {
    expect(sameGuide(g, { ...g, span: undefined })).toBe(true);
    expect(sameGuide({ ...g, span: undefined }, g)).toBe(true);
  });

  it('tells apart guides whose extra fields differ, in either order', () => {
    const a = { ...g, span: undefined };
    const b = { ...g, label: 'x' } as Guide;
    expect(sameGuide(a, b)).toBe(false);
    expect(sameGuide(b, a)).toBe(false);
  });
});
