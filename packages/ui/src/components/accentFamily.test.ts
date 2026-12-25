import { describe, expect, it } from 'vitest';
import { readsAccent } from './accentFamily';

describe('readsAccent', () => {
  it('finds a family name in a var() past spaces and comments, or in a fallback', () => {
    expect(readsAccent('var(--wzl-accent)')).toBe(true);
    expect(readsAccent('var( --wzl-accent )')).toBe(true);
    expect(readsAccent('var(/* inherited */ --wzl-accent)')).toBe(true);
    expect(readsAccent('var(--wzl-accent /* x */, red)')).toBe(true);
    expect(readsAccent('var(--mine, var(--wzl-accent-strong))')).toBe(true);
    expect(readsAccent('color-mix(in oklab, var(--wzl-accent-soft) 50%, white)')).toBe(true);
  });

  it('reads no name inside a comment, nor one a longer name holds', () => {
    expect(readsAccent('red /* var(--wzl-accent) */')).toBe(false);
    expect(readsAccent('var(--wzl-accent-custom)')).toBe(false);
    expect(readsAccent('var(--x--wzl-accent)')).toBe(false);
    expect(readsAccent('#336699')).toBe(false);
  });

  it('is case-sensitive, as custom-property names are', () => {
    expect(readsAccent('var(--WZL-accent)')).toBe(false);
  });
});
