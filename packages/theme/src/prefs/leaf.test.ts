import type { PrefLeaf } from '@weasel-js/prefs';
import { describe, expect, it } from 'vitest';
import { prefOfCss, tokenLeafKind } from './leaf';

const kindOf = (...values: string[]) =>
  tokenLeafKind({ name: 'x', type: 'color', group: 'x', description: '', css: Object.fromEntries(values.map((v, i) => [String(i), v])) }).kind;
const COLOR = { kind: 'color', alpha: true } as unknown as PrefLeaf;

describe('a color token as a pref leaf', () => {
  it('is a color leaf where its hex holds every value it takes', () => {
    expect(kindOf('#ff3366', 'rebeccapurple', 'rgb(14, 15, 18)', 'rgba(230, 231, 233, 0.18)')).toBe('color');
  });

  it('is edited as CSS text where a value is out of the hex’s gamut or finer than 8 bits', () => {
    expect(kindOf('#ff3366', 'oklch(0.7 0.3 30)')).toBe('string');
    expect(kindOf('color(srgb 1.2 0 0)')).toBe('string');
    expect(kindOf('rgb(10% 20% 30%)')).toBe('string');
  });

  it('reads no hex from a pinned value its hex would change', () => {
    expect(prefOfCss(COLOR, 'oklch(0.7 0.3 30)')).toBeUndefined();
    expect(prefOfCss(COLOR, '#336699')).toBe('#336699');
  });
});
