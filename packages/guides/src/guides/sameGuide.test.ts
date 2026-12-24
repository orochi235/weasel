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

  it('reads a field behind a getter', () => {
    class Ruled implements Guide {
      readonly axis = 'x';
      readonly #at: number;
      constructor(readonly id: string, at: number) { this.#at = at; }
      get offset() { return this.#at; }
    }
    expect(sameGuide(new Ruled('g', 20), new Ruled('g', 30))).toBe(false);
    expect(sameGuide(new Ruled('g', 20), { id: 'g', axis: 'x', offset: 20 })).toBe(true);
  });
});
